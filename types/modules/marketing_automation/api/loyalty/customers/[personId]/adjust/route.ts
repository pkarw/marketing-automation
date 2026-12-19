import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { adjustPoints } from "../../../../../lib/loyalty.js";
export const metadata = { POST: { requireAuth: true, requireFeatures: ['marketing_automation.loyalty.adjust'] } };
const bodySchema = z.object({
    delta: z.number().int(),
    reason: z.string().trim().min(5).max(240),
});
function readId(req: Request) {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.indexOf('customers') + 1] ?? '';
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const result = await adjustPoints(em, { tenantId: auth.tenantId, organizationId }, {
        subjectEntityId: readId(req),
        delta: parsed.data.delta,
        reason: parsed.data.reason,
        actorUserId: auth.sub ?? '00000000-0000-4000-8000-000000000000',
    });
    if ('error' in result)
        return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ availablePoints: result.account.availablePoints });
}
