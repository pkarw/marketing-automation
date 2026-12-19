import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { lockBanditWinner } from "../../../../lib/bandit.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.publish'] },
};
const bodySchema = z.object({
    stepId: z.string().min(1),
    winner: z.string().min(1),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    const campaignId = parts[parts.indexOf('bandit') + 1] ?? '';
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const state = await lockBanditWinner(em, { tenantId: auth.tenantId, organizationId }, campaignId, parsed.data.stepId, parsed.data.winner);
    return NextResponse.json({ lockedWinner: state.lockedWinner, weights: state.weights });
}
