import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingCampaign, MarketingCampaignApproval } from "../../../../data/entities.js";
import { buildCampaignPreflight, notifyReviewer, reviewApproval, writeApprovalAudit } from "../../../../lib/approvals.js";
import { canApprove } from "../../../../lib/engine/preflight.js";
import { readPathUuid } from "../../../shared.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.approve'] },
};
export const metadata = routeMetadata;
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId || !auth.sub)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req, 2);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const parsed = z.object({ acknowledgedWarnings: z.boolean().optional(), comment: z.string().optional() }).safeParse(await req.json().catch(() => ({})));
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const approval = await findOneWithDecryption(em, MarketingCampaignApproval, { id, ...scope }, undefined, scope);
    if (!approval)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (approval.resourceType === 'campaign') {
        const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: approval.resourceId, ...scope }, undefined, scope);
        if (campaign) {
            const guardrails = await buildCampaignPreflight(em, scope, campaign, new Date());
            if (!canApprove(guardrails, parsed.success ? parsed.data.acknowledgedWarnings === true : false)) {
                return NextResponse.json({ error: 'Guardrails block approval', guardrails }, { status: 409 });
            }
        }
    }
    try {
        const updated = await reviewApproval(em, container, scope, {
            approvalId: id,
            reviewerId: auth.sub,
            decision: 'approve',
            comment: parsed.success ? parsed.data.comment : undefined,
            acknowledgedWarnings: parsed.success ? parsed.data.acknowledgedWarnings : false,
            now: new Date(),
        });
        await writeApprovalAudit(container, scope, {
            commandId: 'marketing_automation.approval.approved',
            resourceId: updated.id,
            revisionId: updated.revisionId,
            actorId: auth.sub,
        });
        await notifyReviewer(container, em, {
            recipientUserId: updated.submittedBy ?? null,
            title: 'Revision approved',
            body: 'Your campaign revision was approved.',
            href: `/backend/marketing/approvals/${updated.id}`,
        });
        return NextResponse.json({ id: updated.id, status: updated.status });
    }
    catch (error) {
        return NextResponse.json({ error: error instanceof Error ? error.message : 'Cannot approve' }, { status: 409 });
    }
}
