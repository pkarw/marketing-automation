import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingBrandKit } from "../../data/entities.js";
import { listBrandMappings } from "../../lib/brands.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.brands.manage'] },
};
export const metadata = routeMetadata;
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    return NextResponse.json(await listBrandMappings(em, { tenantId: auth.tenantId, organizationId }));
}
export async function PUT(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = z.object({
        salesChannelId: z.string().uuid(),
        kit: z.record(z.string(), z.unknown()).optional(),
        brandKitId: z.string().uuid().optional(),
        communicationChannelId: z.string().uuid().nullable().optional(),
    }).safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    let kit = parsed.data.brandKitId
        ? await findOneWithDecryption(em, MarketingBrandKit, { id: parsed.data.brandKitId, ...scope }, undefined, scope)
        : await findOneWithDecryption(em, MarketingBrandKit, { ...scope, salesChannelId: parsed.data.salesChannelId }, undefined, scope);
    if (!kit) {
        const fallback = await findOneWithDecryption(em, MarketingBrandKit, { ...scope, salesChannelId: null }, undefined, scope);
        kit = em.create(MarketingBrandKit, {
            ...scope,
            salesChannelId: parsed.data.salesChannelId,
            kit: parsed.data.kit ?? fallback?.kit ?? {},
        });
        em.persist(kit);
    }
    else {
        kit.salesChannelId = parsed.data.salesChannelId;
        if (parsed.data.kit)
            kit.kit = parsed.data.kit;
    }
    await em.flush();
    return NextResponse.json({ id: kit.id, salesChannelId: kit.salesChannelId });
}
