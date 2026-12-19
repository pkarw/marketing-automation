import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingCampaign, MarketingIssuedCoupon } from "../../../data/entities.js";
import { attributeCoupons } from "../../../lib/engine/coupon-attribution.js";
import { readCapabilities } from "../../../lib/capabilities.js";
import { resolveBaseCurrencyCode } from "../../../lib/analytics/revenue.js";
import { SALES_ORDERS } from "../../../lib/external/tables.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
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
    const rows = await findWithDecryption(em, MarketingIssuedCoupon, where, { limit: 5000 }, scope);
    const baseCurrency = await resolveBaseCurrencyCode(container, scope);
    const orderNets = new Map<string, number>();
    const orderIds = rows.map((row) => row.orderId).filter((id): id is string => Boolean(id));
    if (capabilities.sales && orderIds.length > 0) {
        try {
            const placeholders = orderIds.map(() => '?').join(', ');
            const orders = await em.execute<Array<{
                id: string;
                grand_total_net_amount: string | number | null;
            }>>(`select id, grand_total_net_amount from ${SALES_ORDERS}
          where tenant_id = ? and organization_id = ? and id in (${placeholders})`, [scope.tenantId, scope.organizationId, ...orderIds]);
            for (const order of orders)
                orderNets.set(order.id, Number(order.grand_total_net_amount ?? 0));
        }
        catch {
            // Sales table missing: fall back to stored discount as a last-resort net.
        }
    }
    const mapped = rows.map((row) => ({
        campaignId: row.campaignId,
        promotionId: row.promotionId ?? null,
        redeemedAt: row.redeemedAt ?? null,
        issuedAt: row.createdAt,
        discountAmount: Number(row.discountAmount ?? 0),
        orderNet: row.orderId ? (orderNets.get(row.orderId) ?? Number(row.discountAmount ?? 0)) : 0,
        refunded: 0,
    }));
    const stats = attributeCoupons(mapped, []);
    const campaigns = await findWithDecryption(em, MarketingCampaign, { ...scope, deletedAt: null }, { fields: ['id', 'name'] }, scope);
    const names = new Map(campaigns.map((campaign) => [campaign.id, campaign.name]));
    const byCampaign = new Map<string, typeof mapped>();
    for (const row of mapped) {
        const list = byCampaign.get(row.campaignId) ?? [];
        list.push(row);
        byCampaign.set(row.campaignId, list);
    }
    return NextResponse.json({
        available: true,
        baseCurrency,
        ...stats,
        campaigns: [...byCampaign.entries()].map(([id, list]) => {
            const campaignStats = attributeCoupons(list, []);
            return {
                campaignId: id,
                campaignName: names.get(id) ?? id,
                issued: campaignStats.issued,
                redeemed: campaignStats.redeemed,
                redemptionRate: campaignStats.redemptionRate,
                trueNetRevenue: campaignStats.trueNetRevenue,
                aovWithCode: campaignStats.aovWithCode,
                aovWithoutCode: campaignStats.aovWithoutCode,
                averageRedeemHours: campaignStats.averageRedeemHours,
            };
        }),
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read revenue/coupons",
    methods: {
        GET: {
            summary: "Read revenue/coupons",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
