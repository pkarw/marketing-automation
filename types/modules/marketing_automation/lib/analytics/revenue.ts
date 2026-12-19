import type { EntityManager } from "@mikro-orm/postgresql";
import type { SubjectScope } from "../subject-document.js";
import { SALES_ORDERS, CUSTOMER_DEALS, CUSTOMER_DEAL_PEOPLE } from "../external/tables.js";
import { hasSales } from "../capabilities.js";
import { attributeByModel, type AttributionModel, type ModelTouch } from "../engine/attribution-models.js";
import { convertAmount, orderRevenue, type RevenueMode } from "../engine/net-revenue.js";
import { DEFAULT_ATTRIBUTION_CONFIG, type AttributionConfig } from "../attribution-config.js";
export type RevenueStream = 'split' | 'orders' | 'deals';
export type RevenueQuery = {
    model: AttributionModel;
    windowDays?: number | null;
    from: Date;
    to: Date;
    stream: RevenueStream;
    revenueMode: RevenueMode;
    config?: AttributionConfig;
};
type TouchSqlRow = {
    conversion_id: string;
    source_id: string;
    source_type: string;
    occurred_at: Date | string;
    currency_code: string | null;
    exchange_rate: string | null;
    status: string | null;
    grand_total_gross_amount: string | null;
    grand_total_net_amount: string | null;
    paid_total_amount: string | null;
    refunded_total_amount: string | null;
    placed_at: Date | string | null;
    customer_entity_id: string | null;
};
const ORDER_TOUCHES_SQL = (eventType: 'clicked' | 'opened') => `
  with touches as (
    select distinct e.campaign_id as source_id,
           'campaign'::text as source_type,
           r.subject_entity_id,
           e.occurred_at
      from marketing_message_send_events e
      join marketing_campaign_runs r on r.id = e.run_id
     where e.type = '${eventType}'
       and e.tenant_id = ?
       and e.organization_id = ?
       and e.occurred_at >= ?
       and e.occurred_at <= ?
       and r.subject_entity_id is not null
  )
  select o.id as conversion_id,
         t.source_id,
         t.source_type,
         t.occurred_at,
         o.currency_code,
         o.exchange_rate::text as exchange_rate,
         o.status,
         o.grand_total_gross_amount::text as grand_total_gross_amount,
         o.grand_total_net_amount::text as grand_total_net_amount,
         o.paid_total_amount::text as paid_total_amount,
         o.refunded_total_amount::text as refunded_total_amount,
         o.placed_at,
         o.customer_entity_id
    from touches t
    join ${SALES_ORDERS} o
      on o.customer_entity_id = t.subject_entity_id
     and o.placed_at > t.occurred_at
     and o.placed_at <= t.occurred_at + make_interval(days => ?)
   where o.tenant_id = ?
     and o.organization_id = ?
     and o.deleted_at is null
     and o.placed_at is not null
     and o.placed_at >= ?
     and o.placed_at <= ?
`;
const DEAL_TOUCHES_SQL = `
  with touches as (
    select distinct e.campaign_id as source_id,
           r.subject_entity_id,
           e.occurred_at
      from marketing_message_send_events e
      join marketing_campaign_runs r on r.id = e.run_id
     where e.type = 'clicked'
       and e.tenant_id = ?
       and e.organization_id = ?
       and e.occurred_at >= ?
       and e.occurred_at <= ?
       and r.subject_entity_id is not null
  )
  select d.id as conversion_id,
         t.source_id,
         'campaign'::text as source_type,
         t.occurred_at,
         d.value_currency as currency_code,
         null::text as exchange_rate,
         d.status,
         d.value_amount::text as grand_total_gross_amount,
         d.value_amount::text as grand_total_net_amount,
         d.value_amount::text as paid_total_amount,
         '0'::text as refunded_total_amount,
         d.updated_at as placed_at,
         p.person_entity_id as customer_entity_id
    from touches t
    join ${CUSTOMER_DEAL_PEOPLE} p on p.person_entity_id = t.subject_entity_id
    join ${CUSTOMER_DEALS} d on d.id = p.deal_id
   where d.tenant_id = ?
     and d.organization_id = ?
     and d.deleted_at is null
     and lower(d.status) in ('won', 'win')
     and d.updated_at > t.occurred_at
     and d.updated_at <= t.occurred_at + make_interval(days => ?)
     and d.updated_at >= ?
     and d.updated_at <= ?
`;
function asDate(value: Date | string | null): Date {
    if (value instanceof Date)
        return value;
    return new Date(value ?? 0);
}
async function resolveFx(container: {
    resolve: <T>(name: string) => T;
} | null, scope: SubjectScope, currency: string | null, orderRate: string | null, base: string): Promise<{
    rate: number | null;
    missing: boolean;
}> {
    if (!currency || currency === base)
        return { rate: 1, missing: false };
    const parsed = orderRate ? Number.parseFloat(orderRate) : NaN;
    if (Number.isFinite(parsed) && parsed > 0)
        return { rate: parsed, missing: false };
    if (!container)
        return { rate: null, missing: true };
    try {
        const exchange = container.resolve<{
            getStoredRatesForOrganizations?: (params: unknown) => Promise<Array<{
                rate?: number;
                from?: string;
                to?: string;
            }>>;
            getRate?: (params: unknown) => Promise<{
                rate?: number;
            } | number | null>;
        }>('exchangeRateService');
        if (typeof exchange.getRate === 'function') {
            const result = await exchange.getRate({
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                from: currency,
                to: base,
            });
            const rate = typeof result === 'number' ? result : result?.rate;
            if (typeof rate === 'number' && rate > 0)
                return { rate, missing: false };
        }
    }
    catch {
        // Missing currencies module is a missing rate, not a crash.
    }
    return { rate: null, missing: true };
}
export async function resolveBaseCurrencyCode(container: {
    resolve: <T>(name: string) => T;
} | null, scope: SubjectScope): Promise<string> {
    if (!container)
        return 'PLN';
    try {
        const service = container.resolve<{
            resolveBaseCurrency: (scope: {
                tenantId: string;
                organizationIds: string[];
            }) => Promise<{
                status: string;
                code?: string;
            }>;
        }>('baseCurrencyService');
        const resolved = await service.resolveBaseCurrency({ tenantId: scope.tenantId, organizationIds: [scope.organizationId] });
        if (resolved.status === 'resolved' && resolved.code)
            return resolved.code;
    }
    catch {
        // Fall through.
    }
    return 'PLN';
}
export async function loadRevenueAttribution(em: EntityManager, scope: SubjectScope, query: RevenueQuery, container: {
    resolve: <T>(name: string) => T;
} | null = null) {
    const config = query.config ?? DEFAULT_ATTRIBUTION_CONFIG;
    const windowDays = query.windowDays ?? config.emailClickDays;
    const baseCurrency = await resolveBaseCurrencyCode(container, scope);
    const empty = {
        baseCurrency,
        model: query.model,
        revenueMode: query.revenueMode,
        orders: { gross: 0, cancelled: 0, refunded: 0, netPaid: 0, count: 0, rpr: 0 },
        deals: { attributed: 0, count: 0, marketingShare: 0 },
        fx: [] as Array<{
            currency: string;
            original: number;
            converted: number;
            rate: number | null;
            missing: boolean;
        }>,
        sources: [] as Array<Record<string, unknown>>,
        series: [] as Array<{
            day: string;
            orders: number;
            deals: number;
        }>,
        missingFxCount: 0,
    };
    const orderRows: TouchSqlRow[] = [];
    if (query.stream !== 'deals' && await hasSales(em)) {
        const clicks = await em.getConnection().execute<TouchSqlRow[]>(ORDER_TOUCHES_SQL('clicked'), [
            scope.tenantId, scope.organizationId, query.from, query.to, windowDays,
            scope.tenantId, scope.organizationId, query.from, query.to,
        ]);
        orderRows.push(...(clicks ?? []));
        if (config.emailOpenEnabled) {
            const opens = await em.getConnection().execute<TouchSqlRow[]>(ORDER_TOUCHES_SQL('opened'), [
                scope.tenantId, scope.organizationId, query.from, query.to, config.emailOpenDays,
                scope.tenantId, scope.organizationId, query.from, query.to,
            ]);
            orderRows.push(...(opens ?? []));
        }
    }
    const dealRows: TouchSqlRow[] = [];
    if (query.stream !== 'orders') {
        try {
            const deals = await em.getConnection().execute<TouchSqlRow[]>(DEAL_TOUCHES_SQL, [
                scope.tenantId, scope.organizationId, query.from, query.to,
                scope.tenantId, scope.organizationId, config.dealDays, query.from, query.to,
            ]);
            dealRows.push(...(deals ?? []));
        }
        catch {
            // customers deals tables may be absent on a partial install.
        }
    }
    const fxMap = new Map<string, {
        original: number;
        converted: number;
        rate: number | null;
        missing: boolean;
    }>();
    let missingFxCount = 0;
    async function sharesFor(rows: TouchSqlRow[], mode: RevenueMode) {
        const touches: ModelTouch[] = [];
        const moneyByConversion = new Map<string, ReturnType<typeof orderRevenue> & {
            converted: number | null;
            currency: string | null;
        }>();
        for (const row of rows) {
            const money = orderRevenue({
                status: row.status,
                grandTotalGross: row.grand_total_gross_amount,
                grandTotalNet: row.grand_total_net_amount,
                paidTotal: row.paid_total_amount,
                refundedTotal: row.refunded_total_amount,
            }, mode);
            const fx = await resolveFx(container, scope, row.currency_code, row.exchange_rate, baseCurrency);
            const converted = fx.missing ? null : convertAmount(money.attributed, fx.rate);
            if (fx.missing)
                missingFxCount += 1;
            moneyByConversion.set(row.conversion_id, { ...money, converted, currency: row.currency_code });
            const bucket = fxMap.get(row.currency_code ?? baseCurrency) ?? { original: 0, converted: 0, rate: fx.rate, missing: fx.missing };
            bucket.original += money.attributed;
            bucket.converted += converted ?? 0;
            bucket.rate = fx.rate;
            bucket.missing = bucket.missing || fx.missing;
            fxMap.set(row.currency_code ?? baseCurrency, bucket);
            touches.push({
                conversionId: row.conversion_id,
                sourceId: row.source_id,
                occurredAt: asDate(row.occurred_at),
                amount: converted ?? 0,
                currencyCode: baseCurrency,
            });
        }
        return { shares: attributeByModel(touches, query.model), moneyByConversion };
    }
    const orderShare = await sharesFor(orderRows, query.revenueMode);
    const dealShare = await sharesFor(dealRows, 'gross_placed');
    const sourceMap = new Map<string, {
        sourceId: string;
        sourceType: string;
        conversions: number;
        revenue: number;
        stream: 'orders' | 'deals';
    }>();
    for (const share of orderShare.shares) {
        const key = `orders:${share.sourceId}`;
        const row = sourceMap.get(key) ?? { sourceId: share.sourceId, sourceType: 'campaign', conversions: 0, revenue: 0, stream: 'orders' as const };
        row.conversions += share.weight;
        row.revenue += share.amount;
        sourceMap.set(key, row);
    }
    for (const share of dealShare.shares) {
        const key = `deals:${share.sourceId}`;
        const row = sourceMap.get(key) ?? { sourceId: share.sourceId, sourceType: 'campaign', conversions: 0, revenue: 0, stream: 'deals' as const };
        row.conversions += share.weight;
        row.revenue += share.amount;
        sourceMap.set(key, row);
    }
    const uniqueOrders = new Set(orderRows.map((row) => row.conversion_id));
    let gross = 0;
    let cancelled = 0;
    let refunded = 0;
    let netPaid = 0;
    for (const id of uniqueOrders) {
        const money = orderShare.moneyByConversion.get(id);
        if (!money)
            continue;
        gross += money.converted === null ? 0 : (money.gross ? (money.converted / (money.attributed || 1)) * money.gross : 0);
        cancelled += money.cancelled;
        refunded += money.refunded;
        netPaid += money.converted ?? 0;
    }
    const uniqueDeals = new Set(dealRows.map((row) => row.conversion_id));
    let dealTotal = 0;
    for (const share of dealShare.shares)
        dealTotal += share.amount;
    return {
        ...empty,
        orders: {
            gross: Math.round(gross * 100) / 100,
            cancelled: Math.round(cancelled * 100) / 100,
            refunded: Math.round(refunded * 100) / 100,
            netPaid: Math.round(netPaid * 100) / 100,
            count: uniqueOrders.size,
            rpr: uniqueOrders.size ? Math.round((netPaid / uniqueOrders.size) * 100) / 100 : 0,
        },
        deals: {
            attributed: Math.round(dealTotal * 100) / 100,
            count: uniqueDeals.size,
            marketingShare: uniqueDeals.size ? 1 : 0,
        },
        fx: [...fxMap.entries()].map(([currency, row]) => ({ currency, ...row })),
        sources: [...sourceMap.values()].map((row) => ({
            ...row,
            revenue: Math.round(row.revenue * 100) / 100,
            rpr: row.conversions ? Math.round((row.revenue / row.conversions) * 100) / 100 : 0,
        })),
        missingFxCount,
        details: { orderTouches: orderRows.length, dealTouches: dealRows.length },
    };
}
export async function loadRevenueDetails(em: EntityManager, scope: SubjectScope, sourceType: string, sourceId: string, query: RevenueQuery, container: {
    resolve: <T>(name: string) => T;
} | null = null) {
    const summary = await loadRevenueAttribution(em, scope, query, container);
    const sources = summary.sources.filter((row) => row.sourceId === sourceId);
    return { ...summary, sourceType, sourceId, sources };
}
