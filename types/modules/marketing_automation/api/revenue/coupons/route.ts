import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingIssuedCoupon } from "../../../data/entities.js";
import { attributeCoupons } from "../../../lib/engine/coupon-attribution.js";
import { readCapabilities } from "../../../lib/capabilities.js";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export const metadata = routeMetadata;
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const capabilities = await readCapabilities(em);
    if (!capabilities.promotions)
        return NextResponse.json({ available: false });
    const url = new URL(req.url);
    const campaignId = url.searchParams.get('campaignId');
    const scope = { tenantId: auth.tenantId, organizationId };
    const where = campaignId ? { ...scope, campaignId } : scope;
    const rows = await em.find(MarketingIssuedCoupon, where, { limit: 5000 });
    const stats = attributeCoupons(rows.map((row) => ({
        campaignId: row.campaignId,
        promotionId: row.promotionId ?? null,
        redeemedAt: row.redeemedAt ?? null,
        issuedAt: row.createdAt,
        discountAmount: Number(row.discountAmount ?? 0),
        orderNet: 0,
        refunded: 0,
    })), []);
    const byCampaign = new Map<string, typeof rows>();
    for (const row of rows) {
        const list = byCampaign.get(row.campaignId) ?? [];
        list.push(row);
        byCampaign.set(row.campaignId, list);
    }
    return NextResponse.json({
        available: true,
        ...stats,
        campaigns: [...byCampaign.entries()].map(([id, list]) => ({
            campaignId: id,
            issued: list.length,
            redeemed: list.filter((row) => row.redeemedAt).length,
        })),
    });
}
