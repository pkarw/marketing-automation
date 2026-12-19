import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingCampaign, MarketingCampaignApproval, MarketingForm } from "../../data/entities.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export const metadata = routeMetadata;
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const url = new URL(req.url);
    const status = url.searchParams.get('status');
    const rows = await findWithDecryption(em, MarketingCampaignApproval, {
        ...scope,
        ...(status ? { status: status as MarketingCampaignApproval['status'] } : {}),
    }, { orderBy: { submittedAt: 'DESC' }, limit: 100 }, scope);
    const campaignIds = rows.filter((row) => row.resourceType === 'campaign').map((row) => row.resourceId);
    const formIds = rows.filter((row) => row.resourceType === 'form').map((row) => row.resourceId);
    const campaigns = campaignIds.length ? await findWithDecryption(em, MarketingCampaign, { ...scope, id: { $in: campaignIds } }, undefined, scope) : [];
    const forms = formIds.length ? await findWithDecryption(em, MarketingForm, { ...scope, id: { $in: formIds } }, undefined, scope) : [];
    const names = new Map<string, string>([
        ...campaigns.map((row) => [row.id, row.name] as const),
        ...forms.map((row) => [row.id, row.title] as const),
    ]);
    return NextResponse.json({
        pendingCount: rows.filter((row) => row.status === 'in_review').length,
        approvals: rows.map((row) => ({
            id: row.id,
            resourceType: row.resourceType,
            resourceId: row.resourceId,
            name: names.get(row.resourceId) ?? row.resourceId,
            revisionId: row.revisionId,
            status: row.status,
            submittedBy: row.submittedBy ?? null,
            submittedAt: row.submittedAt.toISOString(),
            reviewedBy: row.reviewedBy ?? null,
            reviewedAt: row.reviewedAt?.toISOString() ?? null,
        })),
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read approvals",
    methods: {
        GET: {
            summary: "Read approvals",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
