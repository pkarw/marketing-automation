import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingCampaign } from "../../../data/entities.js";
import { buildCampaignPreflight, maybeCreateWorkflowTask, notifyReviewer, readReviewSettings, submitForReview, writeApprovalAudit } from "../../../lib/approvals.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
const bodySchema = z.object({
    resourceType: z.enum(['campaign', 'form']),
    resourceId: z.string().uuid(),
    comment: z.string().trim().max(2000).optional(),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId || !auth.sub)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    if (parsed.data.resourceType === 'campaign') {
        const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: parsed.data.resourceId, ...scope, deletedAt: null }, undefined, scope);
        if (!campaign)
            return NextResponse.json({ error: 'Not found' }, { status: 404 });
        const guardrails = await buildCampaignPreflight(em, scope, campaign, new Date());
        if (guardrails.blockers.length > 0) {
            return NextResponse.json({ error: 'Pre-flight blockers', code: 'marketing_automation.approvals.blocked', guardrails }, { status: 409 });
        }
    }
    let approval;
    try {
        approval = await submitForReview(em, scope, {
            resourceType: parsed.data.resourceType,
            resourceId: parsed.data.resourceId,
            submittedBy: auth.sub,
            comment: parsed.data.comment,
            now: new Date(),
        });
    }
    catch (error) {
        const status = typeof error === 'object' && error && 'status' in error ? Number((error as {
            status?: number;
        }).status) : 500;
        const code = typeof error === 'object' && error && 'code' in error ? String((error as {
            code?: string;
        }).code) : undefined;
        if (status === 409) {
            return NextResponse.json({
                error: error instanceof Error ? error.message : 'Conflict',
                code: code ?? 'marketing_automation.approvals.alreadyInReview',
            }, { status: 409 });
        }
        throw error;
    }
    const settings = await readReviewSettings(container, scope);
    approval.workflowTaskId = await maybeCreateWorkflowTask(em, settings.workflowsBridge);
    await em.flush();
    await writeApprovalAudit(container, scope, {
        commandId: 'marketing_automation.approval.submitted',
        resourceId: approval.id,
        revisionId: approval.revisionId,
        actorId: auth.sub,
        comment: parsed.data.comment,
    });
    await notifyReviewer(container, em, {
        recipientUserId: auth.sub,
        title: 'Campaign submitted for review',
        body: 'A revision is waiting in the approval queue.',
        href: `/backend/marketing/approvals/${approval.id}`,
    });
    return NextResponse.json({ id: approval.id, status: approval.status, reviewUrl: `/backend/marketing/approvals/${approval.id}` });
}
