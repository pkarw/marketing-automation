import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingHoldoutAssignment, MarketingHoldoutGroup } from "../../data/entities.js";
import { liftFromRevenueSamples, twoProportionZTest, type LiftTestResult } from "../engine/lift-stats.js";
import { orderRevenue } from "../engine/net-revenue.js";
import { CUSTOMER_DEAL_PEOPLE, CUSTOMER_DEALS, SALES_ORDERS } from "../external/tables.js";
import { hasSales } from "../capabilities.js";
import { channelBucketKey, UNASSIGNED_CHANNEL_ID } from "../engine/channel-bucket.js";
import type { SubjectScope } from "../scope.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export type LiftStream = 'orders' | 'deals';
export type UnassignedDisclosure = {
    guestOrders: number;
    guestAmount: number;
    guestShare: number;
    unassignedChannelOrders: number;
    unassignedChannelAmount: number;
    unassignedChannelShare: number;
};
export type IncrementalLiftReport = {
    holdoutId: string;
    stream: LiftStream;
    currency: string;
    treatedN: number;
    holdoutN: number;
    treatedRevenue: number;
    holdoutRevenue: number;
    treatedPerContact: number;
    holdoutPerContact: number;
    test: LiftTestResult;
    conversionTest: LiftTestResult;
    series: Array<{
        day: string;
        treated: number;
        holdout: number;
    }>;
    unassigned: UnassignedDisclosure;
    collecting: boolean;
};
type OrderRow = {
    id: string;
    customer_entity_id: string | null;
    channel_id: string | null;
    currency_code: string;
    status: string | null;
    grand_total_gross_amount: string;
    grand_total_net_amount: string;
    paid_total_amount: string;
    refunded_total_amount: string;
    placed_at: Date | string | null;
};
function asDate(value: Date | string | null): Date | null {
    if (!value)
        return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}
export async function loadIncrementalLift(em: EntityManager, scope: SubjectScope, holdoutId: string, options: {
    stream?: LiftStream;
    salesChannelId?: string | null;
    from?: Date;
    to?: Date;
    currency?: string;
} = {}): Promise<IncrementalLiftReport | null> {
    const holdout = await findOneWithDecryption(em, MarketingHoldoutGroup, { id: holdoutId, ...scope }, undefined, scope);
    if (!holdout)
        return null;
    const assignments = await findWithDecryption(em, MarketingHoldoutAssignment, { ...scope, holdoutGroupId: holdoutId }, undefined, scope);
    const treatedIds = assignments.filter((row) => row.bucket === 'treated').map((row) => row.subjectId);
    const holdoutIds = assignments.filter((row) => row.bucket === 'holdout').map((row) => row.subjectId);
    const stream = options.stream ?? 'orders';
    const from = options.from ?? holdout.startsAt ?? holdout.createdAt;
    const to = options.to ?? holdout.endsAt ?? new Date();
    const treatedRevenue = new Map<string, number>(treatedIds.map((id) => [id, 0]));
    const holdoutRevenue = new Map<string, number>(holdoutIds.map((id) => [id, 0]));
    const seriesMap = new Map<string, {
        treated: number;
        holdout: number;
    }>();
    let guestOrders = 0;
    let guestAmount = 0;
    let unassignedChannelOrders = 0;
    let unassignedChannelAmount = 0;
    let orderCount = 0;
    let totalAmount = 0;
    if (stream === 'orders' && await hasSales(em)) {
        const rows = await em.getConnection().execute<OrderRow[]>(`select id, customer_entity_id, channel_id, currency_code, status,
              grand_total_gross_amount, grand_total_net_amount, paid_total_amount, refunded_total_amount, placed_at
         from ${SALES_ORDERS}
        where tenant_id = ? and organization_id = ?
          and placed_at >= ? and placed_at <= ?`, [scope.tenantId, scope.organizationId, from, to]);
        for (const row of rows ?? []) {
            const money = orderRevenue({
                status: row.status,
                grandTotalGross: row.grand_total_gross_amount,
                grandTotalNet: row.grand_total_net_amount,
                paidTotal: row.paid_total_amount,
                refundedTotal: row.refunded_total_amount,
            }, 'net_paid');
            const amount = money.netPaid;
            orderCount += 1;
            totalAmount += amount;
            if (channelBucketKey(row.channel_id) === UNASSIGNED_CHANNEL_ID) {
                unassignedChannelOrders += 1;
                unassignedChannelAmount += amount;
            }
            if (options.salesChannelId && options.salesChannelId !== UNASSIGNED_CHANNEL_ID && row.channel_id !== options.salesChannelId) {
                continue;
            }
            if (options.salesChannelId === UNASSIGNED_CHANNEL_ID && row.channel_id)
                continue;
            if (!row.customer_entity_id) {
                guestOrders += 1;
                guestAmount += amount;
                continue;
            }
            const day = (asDate(row.placed_at) ?? from).toISOString().slice(0, 10);
            const bucket = seriesMap.get(day) ?? { treated: 0, holdout: 0 };
            if (treatedRevenue.has(row.customer_entity_id)) {
                treatedRevenue.set(row.customer_entity_id, (treatedRevenue.get(row.customer_entity_id) ?? 0) + amount);
                bucket.treated += amount;
            }
            else if (holdoutRevenue.has(row.customer_entity_id)) {
                holdoutRevenue.set(row.customer_entity_id, (holdoutRevenue.get(row.customer_entity_id) ?? 0) + amount);
                bucket.holdout += amount;
            }
            seriesMap.set(day, bucket);
        }
    }
    if (stream === 'deals') {
        try {
            const rows = await em.getConnection().execute<Array<{
                id: string;
                status: string | null;
                value_amount: string | null;
                closed_at: Date | string | null;
                person_entity_id: string | null;
            }>>(`select d.id, d.status, d.value_amount, d.updated_at as closed_at, l.person_entity_id
           from ${CUSTOMER_DEALS} d
           left join ${CUSTOMER_DEAL_PEOPLE} l on l.deal_id = d.id
          where d.tenant_id = ? and d.organization_id = ?
            and lower(d.status) in ('won', 'win')
            and d.updated_at >= ? and d.updated_at <= ?`, [scope.tenantId, scope.organizationId, from, to]);
            for (const row of rows ?? []) {
                const amount = Number.parseFloat(row.value_amount ?? '0') || 0;
                if (!row.person_entity_id)
                    continue;
                const day = (asDate(row.closed_at) ?? from).toISOString().slice(0, 10);
                const bucket = seriesMap.get(day) ?? { treated: 0, holdout: 0 };
                if (treatedRevenue.has(row.person_entity_id)) {
                    treatedRevenue.set(row.person_entity_id, (treatedRevenue.get(row.person_entity_id) ?? 0) + amount);
                    bucket.treated += amount;
                }
                else if (holdoutRevenue.has(row.person_entity_id)) {
                    holdoutRevenue.set(row.person_entity_id, (holdoutRevenue.get(row.person_entity_id) ?? 0) + amount);
                    bucket.holdout += amount;
                }
                seriesMap.set(day, bucket);
            }
        }
        catch {
            // Deals module absent: the B2B stream stays empty rather than inventing zeros as lift.
        }
    }
    const treatedSamples = [...treatedRevenue.values()];
    const holdoutSamples = [...holdoutRevenue.values()];
    const test = liftFromRevenueSamples(treatedSamples, holdoutSamples);
    const conversionTest = twoProportionZTest(treatedSamples.filter((value) => value > 0).length, treatedSamples.length, holdoutSamples.filter((value) => value > 0).length, holdoutSamples.length);
    const treatedTotal = treatedSamples.reduce((sum, value) => sum + value, 0);
    const holdoutTotal = holdoutSamples.reduce((sum, value) => sum + value, 0);
    let treatedCum = 0;
    let holdoutCum = 0;
    const series = [...seriesMap.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([day, row]) => {
        treatedCum += treatedIds.length ? (row.treated / treatedIds.length) * 1000 : 0;
        holdoutCum += holdoutIds.length ? (row.holdout / holdoutIds.length) * 1000 : 0;
        return { day, treated: Math.round(treatedCum * 100) / 100, holdout: Math.round(holdoutCum * 100) / 100 };
    });
    return {
        holdoutId,
        stream,
        currency: options.currency ?? 'PLN',
        treatedN: treatedIds.length,
        holdoutN: holdoutIds.length,
        treatedRevenue: Math.round(treatedTotal * 100) / 100,
        holdoutRevenue: Math.round(holdoutTotal * 100) / 100,
        treatedPerContact: treatedIds.length ? treatedTotal / treatedIds.length : 0,
        holdoutPerContact: holdoutIds.length ? holdoutTotal / holdoutIds.length : 0,
        test,
        conversionTest,
        series,
        unassigned: {
            guestOrders,
            guestAmount: Math.round(guestAmount * 100) / 100,
            guestShare: totalAmount > 0 ? guestAmount / totalAmount : 0,
            unassignedChannelOrders,
            unassignedChannelAmount: Math.round(unassignedChannelAmount * 100) / 100,
            unassignedChannelShare: totalAmount > 0 ? unassignedChannelAmount / totalAmount : 0,
        },
        collecting: !test.significant && (test.method === 'insufficient' || (test.pValue != null && test.pValue >= 0.05 && holdoutSamples.filter((v) => v > 0).length < 30)),
    };
}
