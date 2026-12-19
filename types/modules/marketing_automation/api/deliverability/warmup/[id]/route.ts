import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { activateWarmupPlan, pauseWarmupPlan, resumeWarmupPlan } from "../../../../lib/warmup.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.publish'] },
};
const bodySchema = z.object({
    action: z.enum(['activate', 'pause', 'resume', 'step_down']),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = new URL(req.url).pathname.split('/').filter(Boolean).at(-1) ?? '';
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const plan = parsed.data.action === 'activate'
        ? await activateWarmupPlan(em, scope, id)
        : parsed.data.action === 'pause'
            ? await pauseWarmupPlan(em, scope, id)
            : await resumeWarmupPlan(em, scope, id, parsed.data.action === 'step_down' ? 'step_down' : 'same');
    if (!plan)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ id: plan.id, status: plan.status, dayIndex: plan.dayIndex });
}
