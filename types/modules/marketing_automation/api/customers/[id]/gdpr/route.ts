import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { createLogger } from "@open-mercato/shared/lib/logger";
import { exportSubjectData } from "../../../../lib/gdpr.js";
import { mayReadSubjectPii, readPathUuid } from "../../../shared.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse, executeMarketingCommand } from "../../../command-route.js";
/**
 * A customer's marketing data: hand it over, or stop holding it.
 *
 * **No new ACL feature.** Both actions are gated by the pair that already describes them —
 * `marketing_automation.runs.view` (this module's per-customer data) and `customers.people.manage` (the
 * right to change a customer's records). Minting a `gdpr.*` feature would have meant editing the platform's
 * own ACL translation catalogue for a permission that is exactly the intersection of two existing ones, and
 * a module should not grow the platform's permission surface to describe something already describable.
 *
 * GET exports. POST erases, and takes a confirmation in the body — a destructive action reached by URL
 * alone is one somebody performs by accident.
 */
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view', 'customers.people.manage'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view', 'customers.people.manage'] },
};
export const metadata = routeMetadata;
const logger = createLogger('marketing_automation');
const eraseSchema = z.object({
    /** Spelled out rather than a boolean: a mistyped `true` should not erase somebody. */
    confirm: z.literal('erase'),
});
function readCustomerId(req: Request): string | null {
    // .../customers/<id>/gdpr
    return readPathUuid(req, 2);
}
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    /**
     * A scope that cannot be resolved is a 400, never a 401.
     *
     * `apiFetch` reads 401 as an expired session: it refreshes, succeeds, returns to the same page and
     * refreshes again — so answering 401 for "All organizations" did not fail, it looped for ever. The
     * resolver also recovers the actor's own organization where that is still the actor's tenant, which is
     * what keeps a super-admin's own configuration visible instead of unreachable.
     */
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const customerId = readCustomerId(req);
    if (!customerId)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const container = await createRequestContainer();
    if (!await mayReadSubjectPii(container, auth)) {
        return NextResponse.json({ error: 'Reading this customer needs the customers.people.view permission', code: 'marketing_automation.errors.subjectReadForbidden' }, { status: 403 });
    }
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    /**
     * The customer is looked up in scope FIRST, and an unknown id answers 404.
     *
     * Tenant isolation was never in question — every query inside `lib/gdpr.ts` carries both columns, so no
     * other organization's data could leak. What was wrong is the answer: any uuid at all got a 200 with an
     * export of nothing, or an erasure report of all zeros plus a row written to `marketing_subject_erasures`
     * for somebody who was never in this organization. That report is somebody's answer to a legal request, and
     * "we erased everything" about a person who does not exist here is not a true one.
     *
     * The three sibling routes on this same customer — consent, rescore and profile — have always done this.
     */
    const customer = await findOneWithDecryption(em, CustomerEntity, { id: customerId, ...scope, deletedAt: null }, { fields: ['id'] }, scope);
    if (!customer)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const data = await exportSubjectData(em, customerId, scope, new Date());
    return NextResponse.json(data, {
        // Not cacheable by anything: this is one person's complete marketing record.
        headers: { 'cache-control': 'no-store' },
    });
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    // A scope that cannot be resolved is a 400, never a 401: `apiFetch` reads 401 as an expired session and
    // loops. See the first guard in this file.
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const customerId = readCustomerId(req);
    if (!customerId)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const parsed = eraseSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Send {"confirm":"erase"} to erase this customer marketing data', code: 'marketing_automation.errors.eraseNotConfirmed' }, { status: 400 });
    }
    const container = await createRequestContainer();
    if (!await mayReadSubjectPii(container, auth)) {
        return NextResponse.json({ error: 'Reading this customer needs the customers.people.view permission', code: 'marketing_automation.errors.subjectReadForbidden' }, { status: 403 });
    }
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth,
        commandId: 'marketing_automation.gdpr.erase',
        input: { customerId, confirm: parsed.data.confirm },
        resourceKind: 'marketing_automation.gdpr_erasure',
        resourceId: customerId,
        operation: 'custom',
    });
    if ('response' in executed)
        return executed.response;
    const report = executed.result;
    logger.info('marketing subject data erased', {
        subjectEntityId: customerId,
        runs: report.runs,
        messages: report.messages,
        scoreEntries: report.scoreEntries,
        surveyAnswers: report.surveyAnswers,
        referralRows: report.referralRows,
        preferencesDeleted: report.preferencesDeleted,
        productWatchesDeleted: report.productWatchesDeleted,
        consentKept: report.consentKept,
        actor: auth.sub,
    });
    return commandJsonResponse(report, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read customers/id/gdpr",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Export a customer marketing data",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: "Erase a customer marketing data",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: eraseSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
