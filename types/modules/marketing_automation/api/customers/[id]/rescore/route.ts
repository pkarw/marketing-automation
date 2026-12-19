import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { applyRuleScore, isScorableSubject } from "../../../../lib/score-rules.js";
import { loadScorePoints } from "../../../../lib/scores.js";
import { mayReadSubjectPii, readPathUuid } from "../../../shared.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse, executeMarketingCommand } from "../../../command-route.js";
/**
 * Re-evaluates one customer's score rules now.
 *
 * Rules are applied to everybody by a queued pass and once a day; this is the answer to "I just changed a rule,
 * does it do what I meant for THIS customer" without waiting for either. Idempotent: a second call with nothing
 * changed writes nothing.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
export async function POST(req: Request) {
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
    const subjectEntityId = readPathUuid(req, 2);
    if (!subjectEntityId)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const container = await createRequestContainer();
    if (!await mayReadSubjectPii(container, auth)) {
        return NextResponse.json({ error: 'Reading this customer needs the customers.people.view permission', code: 'marketing_automation.errors.subjectReadForbidden' }, { status: 403 });
    }
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const customer = await findOneWithDecryption(em, CustomerEntity, { id: subjectEntityId, ...scope, kind: 'person', deletedAt: null }, { fields: ['id'] }, scope);
    if (!customer)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    // Said out loud rather than answered with "nothing changed", which would read as "the rules do not match".
    if (!(await isScorableSubject(em, subjectEntityId, scope))) {
        return NextResponse.json({ error: 'This customer\'s marketing data was erased, so rules no longer score them', code: 'marketing_automation.errors.subjectErased' }, { status: 409 });
    }
    const executed = await executeMarketingCommand<{
        changed: boolean;
        delta: number;
        points: number;
        matched: unknown;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.customers.rescore',
        input: { subjectEntityId },
        resourceKind: 'marketing_automation.customer_score',
        resourceId: subjectEntityId,
        operation: 'custom',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run customers/id/rescore",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Recalculate a customer\\'s score rules",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
                { status: 409, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
