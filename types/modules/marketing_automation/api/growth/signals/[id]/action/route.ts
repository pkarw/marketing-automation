import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { actOnSignal } from "../../../../../lib/growth.js";
export const metadata = { POST: { requireAuth: true, requireFeatures: ['marketing_automation.growth.manage'] } };
const bodySchema = z.object({ action: z.enum(['snooze', 'dismiss', 'create_drafts']) });
function readId(req: Request) {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.indexOf('signals') + 1] ?? '';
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
    const row = await actOnSignal(em, { tenantId: auth.tenantId, organizationId }, readId(req), parsed.data.action, new Date());
    if (!row)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(row);
}
