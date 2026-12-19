import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingLoyaltyTier } from "../../../data/entities.js";
import { loadOrCreateLoyaltyConfig } from "../../../lib/loyalty.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.loyalty.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.loyalty.manage'] },
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const config = await loadOrCreateLoyaltyConfig(em, scope);
    const tiers = await findWithDecryption(em, MarketingLoyaltyTier, { ...scope, configId: config.id }, { orderBy: { sortOrder: 'ASC' } }, scope);
    return NextResponse.json({ tiers });
}
const bodySchema = z.object({
    key: z.string().trim().min(1).max(40),
    name: z.string().trim().min(1).max(80),
    threshold: z.number().min(0),
    pointsMultiplier: z.number().min(0.1).max(10).optional(),
    customerGroupId: z.string().uuid().nullable().optional(),
});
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
    const scope = { tenantId: auth.tenantId, organizationId };
    const config = await loadOrCreateLoyaltyConfig(em, scope);
    const row = em.create(MarketingLoyaltyTier, {
        ...scope,
        configId: config.id,
        key: parsed.data.key,
        name: parsed.data.name,
        threshold: String(parsed.data.threshold),
        pointsMultiplier: String(parsed.data.pointsMultiplier ?? 1),
        customerGroupId: parsed.data.customerGroupId ?? null,
        sortOrder: 10,
    });
    em.persist(row);
    await em.flush();
    return NextResponse.json({ id: row.id }, { status: 201 });
}
