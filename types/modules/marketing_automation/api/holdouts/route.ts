import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingHoldoutGroup } from "../../data/entities.js";
import { clampHoldoutPercent } from "../../lib/engine/holdout.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.analytics.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.holdout.manage'] },
};
export const metadata = routeMetadata;
const createSchema = z.object({
    name: z.string().trim().min(1).max(120),
    scope: z.enum(['global', 'campaign']).default('global'),
    campaignId: z.string().uuid().nullable().optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
    holdoutPercent: z.number().min(5).max(20).default(10),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    autoEnd: z.boolean().optional(),
    activate: z.boolean().optional(),
});
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const rows = await findWithDecryption(em, MarketingHoldoutGroup, { tenantId: auth.tenantId, organizationId }, { orderBy: { createdAt: 'DESC' } }, { tenantId: auth.tenantId, organizationId: organizationId });
    return NextResponse.json({
        holdouts: rows.map((row) => ({
            id: row.id,
            name: row.name,
            scope: row.scope,
            campaignId: row.campaignId ?? null,
            salesChannelId: row.salesChannelId ?? null,
            holdoutPercent: row.holdoutPercent,
            status: row.status,
            startsAt: row.startsAt?.toISOString() ?? null,
            endsAt: row.endsAt?.toISOString() ?? null,
            autoEnd: row.autoEnd,
        })),
    });
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    if (parsed.data.scope === 'global' && parsed.data.activate) {
        const active = await findOneWithDecryption(em, MarketingHoldoutGroup, { ...scope, scope: 'global', status: 'active' }, undefined, scope);
        if (active) {
            return NextResponse.json({
                error: 'An active global holdout already exists',
                code: 'marketing_automation.holdout.globalActive',
                existingId: active.id,
            }, { status: 409 });
        }
    }
    const row = em.create(MarketingHoldoutGroup, {
        ...scope,
        name: parsed.data.name,
        scope: parsed.data.scope,
        campaignId: parsed.data.campaignId ?? null,
        salesChannelId: parsed.data.salesChannelId ?? null,
        holdoutPercent: clampHoldoutPercent(parsed.data.holdoutPercent),
        status: parsed.data.activate ? 'active' : 'draft',
        startsAt: parsed.data.startsAt ? new Date(parsed.data.startsAt) : new Date(),
        endsAt: parsed.data.endsAt ? new Date(parsed.data.endsAt) : null,
        autoEnd: parsed.data.autoEnd ?? true,
        createdBy: auth.sub ?? null,
    });
    em.persist(row);
    await em.flush();
    return NextResponse.json({ id: row.id, status: row.status }, { status: 201 });
}
