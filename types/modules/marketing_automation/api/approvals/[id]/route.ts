import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingApprovalComment, MarketingCampaign, MarketingCampaignApproval, MarketingCampaignRevision, MarketingForm } from "../../../data/entities.js";
import { buildCampaignPreflight } from "../../../lib/approvals.js";
import { readPathUuid } from "../../shared.js";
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
    const id = readPathUuid(req);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const approval = await findOneWithDecryption(em, MarketingCampaignApproval, { id, ...scope }, undefined, scope);
    if (!approval)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const comments = await findWithDecryption(em, MarketingApprovalComment, { ...scope, approvalId: approval.id }, { orderBy: { createdAt: 'ASC' } }, scope);
    let before: unknown = null;
    let after: unknown = null;
    let name = approval.resourceId;
    let guardrails = { blockers: [] as unknown[], warnings: [] as unknown[] };
    if (approval.resourceType === 'campaign') {
        const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: approval.resourceId, ...scope }, undefined, scope);
        name = campaign?.name ?? name;
        after = campaign?.definition ?? null;
        const revisions = await findWithDecryption(em, MarketingCampaignRevision, { ...scope, campaignId: approval.resourceId }, { orderBy: { version: 'DESC' }, limit: 2 }, scope);
        before = revisions[1]?.definition ?? revisions[0]?.definition ?? null;
        if (campaign)
            guardrails = await buildCampaignPreflight(em, scope, campaign, new Date());
    }
    else {
        const form = await findOneWithDecryption(em, MarketingForm, { id: approval.resourceId, ...scope }, undefined, scope);
        name = form?.title ?? name;
        after = form ?? null;
    }
    return NextResponse.json({
        approval: {
            id: approval.id,
            resourceType: approval.resourceType,
            resourceId: approval.resourceId,
            name,
            revisionId: approval.revisionId,
            status: approval.status,
            submittedBy: approval.submittedBy ?? null,
            submittedAt: approval.submittedAt.toISOString(),
            reviewedBy: approval.reviewedBy ?? null,
            reviewedAt: approval.reviewedAt?.toISOString() ?? null,
        },
        comments: comments.map((row) => ({
            id: row.id,
            authorId: row.authorId,
            body: row.body,
            targetStepId: row.targetStepId ?? null,
            createdAt: row.createdAt.toISOString(),
        })),
        diff: { before, after },
        guardrails,
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read approvals/id",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read approvals/id",
            tags: ['Marketing Automation'],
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
