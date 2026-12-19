import type { EntityManager } from "@mikro-orm/postgresql";
import { SALES_ORDERS } from "../external/tables.js";
import { hasSales } from "../capabilities.js";
import { orderRevenue } from "../engine/net-revenue.js";
export type BroadcastVariantStats = {
    variantId: string;
    reached: number;
    opened: number;
    clicked: number;
    revenueNetPaid: number;
    revenueGross: number;
    ordersCount: number;
    rpr: number;
    liftPercent: number;
};
export async function loadBroadcastVariantStats(em: EntityManager, campaignId: string, scope: {
    tenantId: string;
    organizationId: string;
}): Promise<BroadcastVariantStats[]> {
    const rows = await em.execute<Array<{
        variant_id: string;
        reached: number;
        opened: number;
        clicked: number;
    }>>(`select r.context->>'broadcastVariantId' as variant_id,
            count(distinct r.id)::int as reached,
            count(distinct e.run_id) filter (where e.type = 'opened')::int as opened,
            count(distinct e.run_id) filter (where e.type = 'clicked')::int as clicked
       from marketing_campaign_runs r
       left join marketing_message_send_events e
         on e.run_id = r.id
        and e.tenant_id = r.tenant_id
        and e.organization_id = r.organization_id
        and e.campaign_id = r.campaign_id
      where r.campaign_id = ?
        and r.tenant_id = ?
        and r.organization_id = ?
        and r.context->>'broadcastVariantId' is not null
      group by 1`, [campaignId, scope.tenantId, scope.organizationId]);
    const stats = new Map<string, BroadcastVariantStats>();
    for (const row of rows ?? []) {
        stats.set(row.variant_id, {
            variantId: row.variant_id,
            reached: Number(row.reached) || 0,
            opened: Number(row.opened) || 0,
            clicked: Number(row.clicked) || 0,
            revenueNetPaid: 0,
            revenueGross: 0,
            ordersCount: 0,
            rpr: 0,
            liftPercent: 0,
        });
    }
    if (await hasSales(em)) {
        try {
            const orders = await em.execute<Array<{
                variant_id: string;
                order_id: string;
                status: string | null;
                grand_total_gross_amount: string | null;
                grand_total_net_amount: string | null;
                paid_total_amount: string | null;
                refunded_total_amount: string | null;
            }>>(`select r.context->>'broadcastVariantId' as variant_id,
                o.id as order_id,
                o.status,
                o.grand_total_gross_amount::text as grand_total_gross_amount,
                o.grand_total_net_amount::text as grand_total_net_amount,
                o.paid_total_amount::text as paid_total_amount,
                o.refunded_total_amount::text as refunded_total_amount
           from marketing_campaign_runs r
           join ${SALES_ORDERS} o
             on o.customer_entity_id = r.subject_entity_id
            and o.placed_at >= r.started_at
            and o.placed_at <= r.started_at + interval '7 days'
          where r.campaign_id = ?
            and r.tenant_id = ?
            and r.organization_id = ?
            and r.context->>'broadcastVariantId' is not null
            and o.tenant_id = ?
            and o.organization_id = ?
            and o.deleted_at is null
            and o.placed_at is not null`, [campaignId, scope.tenantId, scope.organizationId, scope.tenantId, scope.organizationId]);
            const seen = new Set<string>();
            for (const order of orders ?? []) {
                const key = `${order.variant_id}:${order.order_id}`;
                if (seen.has(key))
                    continue;
                seen.add(key);
                const row = stats.get(order.variant_id);
                if (!row)
                    continue;
                const money = orderRevenue({
                    status: order.status,
                    grandTotalGross: order.grand_total_gross_amount,
                    grandTotalNet: order.grand_total_net_amount,
                    paidTotal: order.paid_total_amount,
                    refundedTotal: order.refunded_total_amount,
                }, 'net_paid');
                row.ordersCount += 1;
                row.revenueNetPaid += money.netPaid;
                row.revenueGross += money.gross;
            }
        }
        catch {
            // Sales tables may be absent.
        }
    }
    const list = [...stats.values()].map((row) => ({
        ...row,
        revenueNetPaid: Math.round(row.revenueNetPaid * 100) / 100,
        revenueGross: Math.round(row.revenueGross * 100) / 100,
        rpr: row.reached ? Math.round((row.revenueNetPaid / row.reached) * 100) / 100 : 0,
    }));
    const baseline = list[0]?.rpr ?? 0;
    return list.map((row) => ({
        ...row,
        liftPercent: baseline > 0 ? Math.round(((row.rpr - baseline) / baseline) * 1000) / 10 : 0,
    }));
}
