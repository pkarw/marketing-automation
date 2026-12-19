import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingApprovalComment, MarketingCampaignApproval } from "../../../../data/entities.js";
import { readPathUuid } from "../../../shared.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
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
    const parsed = z.object({ body: z.string().trim().min(1).max(4000), targetStepId: z.string().max(80).optional() }).safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const approval = await findOneWithDecryption(em, MarketingCampaignApproval, { id, ...scope }, undefined, scope);
    if (!approval)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const comment = em.create(MarketingApprovalComment, {
        ...scope,
        approvalId: approval.id,
        authorId: auth.sub,
        body: parsed.data.body,
        targetStepId: parsed.data.targetStepId ?? null,
    });
    em.persist(comment);
    await em.flush();
    return NextResponse.json({ id: comment.id });
}
