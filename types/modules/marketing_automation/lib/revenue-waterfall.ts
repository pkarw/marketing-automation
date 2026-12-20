import type { EntityManager } from "@mikro-orm/postgresql";
import { hasSales } from "./capabilities.js";
import { isPostedCreditMemoStatus, resolveHistoricalFx, trueNetPaidWaterfall } from "./engine/net-revenue.js";
import { resolveBaseCurrencyCode } from "./analytics/revenue.js";
import { SALES_CREDIT_MEMOS, SALES_ORDERS, SALES_RETURNS } from "./external/tables.js";
export type WaterfallScope = {
    tenantId: string;
    organizationId: string;
};
type OrderRow = {
    id: string;
    status: string | null;
    currency_code: string | null;
    exchange_rate: string | null;
    grand_total_gross_amount: string | null;
    grand_total_net_amount: string | null;
    refunded_total_amount: string | null;
    placed_at: Date | string | null;
};
type MemoRow = {
    order_id: string;
    status: string | null;
    total: string | null;
};
type ReturnRow = {
    order_id: string;
    total: string | null;
};
function money(value: string | number | null | undefined): number {
    if (typeof value === 'number')
        return Number.isFinite(value) ? value : 0;
    if (typeof value !== 'string' || !value.trim())
        return 0;
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
}
export const FX_LOOKUP_TIMEOUT_MS = 1500;
export function hasValidExchangeRate(rate: string | number | null | undefined): boolean {
    return money(rate) > 0;
}
export function fxLookupDay(placedAt: Date | string | null | undefined): string | null {
    if (!placedAt)
        return null;
    const date = placedAt instanceof Date ? placedAt : new Date(placedAt);
    if (Number.isNaN(date.getTime()))
        return null;
    return date.toISOString().slice(0, 10);
}
export function needsHistoricalFxLookup(currency: string | null | undefined, baseCurrency: string, orderRate: string | number | null | undefined): boolean {
    if (!currency || currency === baseCurrency)
        return false;
    return !hasValidExchangeRate(orderRate);
}
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        return await Promise.race([
            promise,
            new Promise<T>((_, reject) => {
                timer = setTimeout(() => reject(new Error('fx_lookup_timeout')), ms);
            }),
        ]);
    }
    finally {
        if (timer)
            clearTimeout(timer);
    }
}
export async function lookupHistoricalRate(lookup: (currency: string, day: string) => Promise<number | null>, cache: Map<string, Promise<number | null>>, currency: string, placedAt: Date | string | null, timeoutMs = FX_LOOKUP_TIMEOUT_MS): Promise<number | null> {
    const day = fxLookupDay(placedAt);
    if (!day)
        return null;
    const key = `${currency}:${day}`;
    const cached = cache.get(key);
    if (cached)
        return cached;
    const pending = withTimeout(lookup(currency, day), timeoutMs).catch(() => null);
    cache.set(key, pending);
    return pending;
}
async function historicalRate(container: {
    resolve: <T>(name: string) => T;
} | null, scope: WaterfallScope, currency: string | null, placedAt: Date | string | null, base: string): Promise<number | null> {
    if (!currency || currency === base || !container || !placedAt)
        return null;
    try {
        const exchange = container.resolve<{
            getRate?: (params: unknown) => Promise<{
                rate?: number;
            } | number | null>;
        }>('exchangeRateService');
        if (typeof exchange.getRate !== 'function')
            return null;
        const result = await exchange.getRate({
            fromCurrencyCode: currency,
            toCurrencyCode: base,
            date: placedAt instanceof Date ? placedAt : new Date(placedAt),
            scope,
            options: { maxDaysBack: 7 },
        });
        const rate = typeof result === 'number' ? result : result?.rate;
        return typeof rate === 'number' && rate > 0 ? rate : null;
    }
    catch {
        return null;
    }
}
export async function loadRevenueWaterfall(em: EntityManager, container: {
    resolve: <T>(name: string) => T;
} | null, scope: WaterfallScope): Promise<{
    available: boolean;
    baseCurrency: string;
    gross: number;
    cancelled: number;
    returns: number;
    creditMemos: number;
    netPaid: number;
    fxEstimatedCount: number;
    orders: Array<{
        id: string;
        currency: string | null;
        original: number;
        converted: number | null;
        fxSource: string;
        fxEstimated: boolean;
        creditMemos: Array<{
            number: string | null;
            amount: number;
        }>;
    }>;
}> {
    const baseCurrency = await resolveBaseCurrencyCode(container, scope);
    if (!(await hasSales(em))) {
        return {
            available: false,
            baseCurrency,
            gross: 0,
            cancelled: 0,
            returns: 0,
            creditMemos: 0,
            netPaid: 0,
            fxEstimatedCount: 0,
            orders: [],
        };
    }
    const orders = await em.getConnection().execute<OrderRow[]>(`select id::text as id, status, currency_code, exchange_rate::text as exchange_rate,
            grand_total_gross_amount::text as grand_total_gross_amount,
            grand_total_net_amount::text as grand_total_net_amount,
            refunded_total_amount::text as refunded_total_amount,
            placed_at
       from ${SALES_ORDERS}
      where tenant_id = ? and organization_id = ? and deleted_at is null
      order by placed_at desc
      limit 500`, [scope.tenantId, scope.organizationId]);
    let memos: MemoRow[] = [];
    try {
        memos = await em.getConnection().execute<MemoRow[]>(`select order_id::text as order_id, status, coalesce(grand_total_gross_amount, grand_total_net_amount, 0)::text as total
         from ${SALES_CREDIT_MEMOS}
        where tenant_id = ? and organization_id = ? and deleted_at is null`, [scope.tenantId, scope.organizationId]);
    }
    catch {
        memos = [];
    }
    let returns: ReturnRow[] = [];
    try {
        returns = await em.getConnection().execute<ReturnRow[]>(`select order_id::text as order_id, coalesce(grand_total_gross_amount, grand_total_net_amount, 0)::text as total
         from ${SALES_RETURNS}
        where tenant_id = ? and organization_id = ? and deleted_at is null`, [scope.tenantId, scope.organizationId]);
    }
    catch {
        returns = [];
    }
    const memoByOrder = new Map<string, number>();
    for (const memo of memos) {
        if (!isPostedCreditMemoStatus(memo.status))
            continue;
        memoByOrder.set(memo.order_id, (memoByOrder.get(memo.order_id) ?? 0) + money(memo.total));
    }
    const returnByOrder = new Map<string, number>();
    for (const row of returns) {
        returnByOrder.set(row.order_id, (returnByOrder.get(row.order_id) ?? 0) + money(row.total));
    }
    let gross = 0;
    let cancelled = 0;
    let returnTotal = 0;
    let creditMemoTotal = 0;
    let fxEstimatedCount = 0;
    const fxCache = new Map<string, Promise<number | null>>();
    const details: Array<{
        id: string;
        currency: string | null;
        original: number;
        converted: number | null;
        fxSource: string;
        fxEstimated: boolean;
        creditMemos: Array<{
            number: string | null;
            amount: number;
        }>;
    }> = [];
    for (const order of orders) {
        const original = money(order.grand_total_gross_amount) || money(order.grand_total_net_amount);
        const sameCurrency = !order.currency_code || order.currency_code === baseCurrency;
        const historical = needsHistoricalFxLookup(order.currency_code, baseCurrency, order.exchange_rate)
            ? await lookupHistoricalRate((currency, day) => historicalRate(container, scope, currency, `${day}T00:00:00.000Z`, baseCurrency), fxCache, order.currency_code ?? baseCurrency, order.placed_at)
            : null;
        const fx = resolveHistoricalFx({
            orderRate: sameCurrency ? 1 : order.exchange_rate,
            historicalRate: historical,
            estimatedRate: 1,
        });
        if (fx.fxEstimated)
            fxEstimatedCount += 1;
        const converted = fx.rate ? Math.round(original * fx.rate * 100) / 100 : original;
        const isCancelled = (order.status ?? '').toLowerCase() === 'cancelled' || (order.status ?? '').toLowerCase() === 'canceled';
        gross += converted;
        if (isCancelled)
            cancelled += converted;
        else {
            returnTotal += (returnByOrder.get(order.id) ?? 0) * (fx.rate ?? 1);
            creditMemoTotal += (memoByOrder.get(order.id) ?? 0) * (fx.rate ?? 1);
        }
        details.push({
            id: order.id,
            currency: order.currency_code,
            original,
            converted,
            fxSource: fx.source,
            fxEstimated: fx.fxEstimated,
            creditMemos: [],
        });
    }
    const waterfall = trueNetPaidWaterfall({
        gross,
        cancelled,
        returns: returnTotal,
        creditMemos: creditMemoTotal,
    });
    return {
        available: true,
        baseCurrency,
        ...waterfall,
        fxEstimatedCount,
        orders: details,
    };
}
