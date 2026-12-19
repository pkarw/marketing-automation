import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import type { ProgressService } from "@open-mercato/core/modules/progress/lib/progressService";
import { MarketingSegment } from "../../../../data/entities.js";
import { enqueueSegmentAction } from "../../../../lib/queue.js";
import { readPathUuid } from "../../../shared.js";
import type { RbacService } from "@open-mercato/core/modules/auth/services/rbacService";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse, executeMarketingCommand } from "../../../command-route.js";
/**
 * Starts a bulk action over everybody in a segment.
 *
 * Returns 202 with a progress job id and does none of the work: tagging ten thousand customers is not a
 * request, and an operator who navigates away must not cancel it by accident.
 *
 * The job carries the SEGMENT, not the member list — membership is resolved when it runs, so an action acts
 * on who is in the segment then rather than on a list that was stale before it was written.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
const bodySchema = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('add_tag'), tagId: z.string().uuid() }),
    z.object({
        kind: z.literal('add_points'),
        points: z.number().int().refine((value) => value !== 0, { message: 'points must not be zero' }),
        reason: z.string().trim().max(200).optional(),
    }),
]);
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
    // .../segments/<id>/actions
    const segmentId = readPathUuid(req, 2);
    if (!segmentId)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return NextResponse.json({
            error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
            code: 'marketing_automation.validation.invalidPayload',
        }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    /**
     * Tagging customers needs the grant that protects customers, not the one that protects campaigns.
     *
     * `add_tag` writes to the CRM through `customers.tags.assign`, and core's own route for that single
     * write requires `customers.activities.manage`. Accepting `campaigns.manage` alone here meant the bulk
     * form over ten thousand people was easier to reach than tagging one of them by hand — a permission
     * boundary that holds for one record and not for the set is not a boundary.
     *
     * Checked inline rather than declared, because which grant applies depends on the action in the body:
     * `add_points` writes this module's own score ledger and no CRM row.
     */
    if (parsed.data.kind === 'add_tag') {
        const rbac = container.resolve<RbacService>('rbacService');
        const mayTag = await rbac.userHasAllFeatures(auth.sub, ['customers.activities.manage'], { tenantId: auth.tenantId ?? null, organizationId });
        if (!mayTag) {
            return NextResponse.json({
                error: 'Tagging customers needs the customers.activities.manage permission',
                code: 'marketing_automation.errors.tagGrantRequired',
            }, { status: 403 });
        }
    }
    const executed = await executeMarketingCommand<{
        ok: true;
        progressJobId: string;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.segments.run_action',
        input: { segmentId, action: parsed.data },
        resourceKind: 'marketing_automation.segment',
        resourceId: segmentId,
        operation: 'custom',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 202, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run segments/id/actions",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Apply an action to everybody in a segment",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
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
