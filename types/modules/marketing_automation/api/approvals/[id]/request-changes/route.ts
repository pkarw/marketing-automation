import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { notifyReviewer, reviewApproval, writeApprovalAudit } from "../../../../lib/approvals.js";
import { readPathUuid } from "../../../shared.js";
import { MarketingCampaignApproval } from "../../../../data/entities.js";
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
    const parsed = z.object({ comment: z.string().trim().min(1).max(4000) }).safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'A comment is required', code: 'marketing_automation.approvals.request_changes.comment_required' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    try {
        const updated = await reviewApproval(em, container, scope, {
            approvalId: id,
            reviewerId: auth.sub,
            decision: 'request_changes',
            comment: parsed.data.comment,
            now: new Date(),
        });
        await writeApprovalAudit(container, scope, {
            commandId: 'marketing_automation.approval.changes_requested',
            resourceId: updated.id,
            revisionId: updated.revisionId,
            actorId: auth.sub,
            comment: parsed.data.comment,
        });
        const row = await findOneWithDecryption(em, MarketingCampaignApproval, { id, ...scope }, undefined, scope);
        await notifyReviewer(container, em, {
            recipientUserId: row?.submittedBy ?? null,
            title: 'Changes requested',
            body: parsed.data.comment,
            href: `/backend/marketing/approvals/${updated.id}`,
        });
        return NextResponse.json({ id: updated.id, status: updated.status });
    }
    catch (error) {
        return NextResponse.json({ error: error instanceof Error ? error.message : 'Cannot request changes' }, { status: 409 });
    }
}
