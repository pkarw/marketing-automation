import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingHoldoutGroup } from "../../../data/entities.js";
import { readPathUuid } from "../../shared.js";
import { clampHoldoutPercent } from "../../../lib/engine/holdout.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    PATCH: { requireAuth: true, requireFeatures: ['marketing_automation.holdout.manage'] },
};
export const metadata = routeMetadata;
const patchSchema = z.object({
    name: z.string().trim().min(1).max(120).optional(),
    holdoutPercent: z.number().min(5).max(20).optional(),
    status: z.enum(['draft', 'active', 'ended']).optional(),
    endsAt: z.string().datetime().nullable().optional(),
    autoEnd: z.boolean().optional(),
});
export async function PATCH(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const row = await findOneWithDecryption(em, MarketingHoldoutGroup, { id, tenantId: auth.tenantId, organizationId }, undefined, { tenantId: auth.tenantId, organizationId: organizationId });
    if (!row)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (parsed.data.name)
        row.name = parsed.data.name;
    if (parsed.data.holdoutPercent != null)
        row.holdoutPercent = clampHoldoutPercent(parsed.data.holdoutPercent);
    if (parsed.data.status)
        row.status = parsed.data.status;
    if (parsed.data.endsAt !== undefined)
        row.endsAt = parsed.data.endsAt ? new Date(parsed.data.endsAt) : null;
    if (parsed.data.autoEnd !== undefined)
        row.autoEnd = parsed.data.autoEnd;
    await em.flush();
    return NextResponse.json({ id: row.id, status: row.status });
}
