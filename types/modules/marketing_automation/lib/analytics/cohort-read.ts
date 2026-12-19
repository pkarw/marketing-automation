import type { EntityManager } from "@mikro-orm/postgresql";
import { buildCohortMatrix, type CohortMember } from "../engine/cohorts.js";
import { orderRevenue } from "../engine/net-revenue.js";
import { SALES_ORDERS } from "../external/tables.js";
import { hasSales } from "../capabilities.js";
import { UNASSIGNED_CHANNEL_ID } from "../engine/channel-bucket.js";
import { firstPlacedAtByCustomer } from "./cohort-acquire.js";
import type { SubjectScope } from "../scope.js";
export async function loadCohortRetention(em: EntityManager, scope: SubjectScope, options: {
    groupBy?: 'month' | 'source' | 'campaign' | 'channel';
    salesChannelId?: string | null;
    from?: Date;
    to?: Date;
    now?: Date;
} = {}) {
    if (!await hasSales(em)) {
        return { available: false, rows: [], unassignedShare: 0 };
    }
    const from = options.from ?? new Date(Date.now() - 365 * 86400000);
    const to = options.to ?? new Date();
    const now = options.now ?? new Date();
    const orders = await em.getConnection().execute<Array<{
        customer_entity_id: string | null;
        channel_id: string | null;
        placed_at: Date | string | null;
        deleted_at: Date | string | null;
        status: string | null;
        grand_total_gross_amount: string;
        grand_total_net_amount: string;
        paid_total_amount: string;
        refunded_total_amount: string;
    }>>(`select customer_entity_id, channel_id, placed_at, deleted_at, status,
            grand_total_gross_amount, grand_total_net_amount, paid_total_amount, refunded_total_amount
       from ${SALES_ORDERS}
      where tenant_id = ? and organization_id = ?
        and deleted_at is null
        and placed_at is not null`, [scope.tenantId, scope.organizationId]);
    const firstOrder = firstPlacedAtByCustomer((orders ?? []).map((order) => ({
        customerEntityId: order.customer_entity_id,
        placedAt: order.placed_at,
        deletedAt: order.deleted_at,
    })));
    const byCustomer = new Map<string, CohortMember>();
    for (const [subjectId, acquiredAt] of firstOrder) {
        if (acquiredAt.getTime() < from.getTime() || acquiredAt.getTime() > to.getTime())
            continue;
        byCustomer.set(subjectId, {
            subjectId,
            acquiredAt,
            orderAts: [],
            revenue: 0,
            channelId: null,
        });
    }
    let unassigned = 0;
    let total = 0;
    for (const order of orders ?? []) {
        const amount = orderRevenue({
            status: order.status,
            grandTotalGross: order.grand_total_gross_amount,
            grandTotalNet: order.grand_total_net_amount,
            paidTotal: order.paid_total_amount,
            refundedTotal: order.refunded_total_amount,
        }, 'net_paid').netPaid;
        total += 1;
        if (!order.channel_id)
            unassigned += 1;
        if (options.salesChannelId === UNASSIGNED_CHANNEL_ID && order.channel_id)
            continue;
        if (options.salesChannelId && options.salesChannelId !== UNASSIGNED_CHANNEL_ID && order.channel_id !== options.salesChannelId)
            continue;
        if (!order.customer_entity_id)
            continue;
        const member = byCustomer.get(order.customer_entity_id);
        if (!member || !order.placed_at)
            continue;
        member.orderAts.push(new Date(order.placed_at));
        member.revenue += amount;
        if (!member.channelId)
            member.channelId = order.channel_id;
    }
    return {
        available: true,
        rows: buildCohortMatrix([...byCustomer.values()], now, options.groupBy ?? 'month'),
        unassignedShare: total > 0 ? unassigned / total : 0,
    };
}
