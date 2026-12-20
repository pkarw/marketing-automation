import { hasSales } from "./capabilities.js";
import { isPostedCreditMemoStatus, resolveHistoricalFx, trueNetPaidWaterfall } from "./engine/net-revenue.js";
import { resolveBaseCurrencyCode } from "./analytics/revenue.js";
import { EXCHANGE_RATES, SALES_CREDIT_MEMOS, SALES_ORDERS, SALES_RETURNS } from "./external/tables.js";
function money(value) {
    if (typeof value === 'number')
        return Number.isFinite(value) ? value : 0;
    if (typeof value !== 'string' || !value.trim())
        return 0;
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
}
export function hasValidExchangeRate(rate) {
    return money(rate) > 0;
}
export function fxLookupDay(placedAt) {
    if (!placedAt)
        return null;
    const date = placedAt instanceof Date ? placedAt : new Date(placedAt);
    if (Number.isNaN(date.getTime()))
        return null;
    return date.toISOString().slice(0, 10);
}
export function needsHistoricalFxLookup(currency, baseCurrency, orderRate) {
    if (!currency || currency === baseCurrency)
        return false;
    return !hasValidExchangeRate(orderRate);
}
function asDate(value) {
    if (!value)
        return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}
export function normalizeLocalFxRates(rows) {
    const rates = [];
    for (const row of rows) {
        const rate = money(row.rate);
        const date = asDate(row.date);
        if (!(rate > 0) || !date)
            continue;
        rates.push({
            fromCurrency: row.from_currency_code,
            toCurrency: row.to_currency_code,
            rate,
            date,
        });
    }
    return rates.sort((left, right) => right.date.getTime() - left.date.getTime());
}
export function pickLocalHistoricalRate(rates, currency, baseCurrency, placedAt) {
    const orderDate = asDate(placedAt);
    const pair = rates
        .map((row) => {
        if (row.fromCurrency === currency && row.toCurrency === baseCurrency)
            return row;
        if (row.fromCurrency === baseCurrency && row.toCurrency === currency && row.rate > 0) {
            return { ...row, rate: 1 / row.rate };
        }
        return null;
    })
        .filter((row) => row != null && row.rate > 0);
    if (pair.length === 0)
        return null;
    if (orderDate) {
        const earlier = pair.find((row) => row.date.getTime() <= orderDate.getTime());
        if (earlier)
            return earlier.rate;
    }
    return pair[0]?.rate ?? null;
}
async function loadLocalExchangeRates(em, scope, currencies, baseCurrency) {
    if (currencies.length === 0)
        return [];
    const placeholders = currencies.map(() => '?').join(', ');
    try {
        const rows = await em.getConnection().execute(`select from_currency_code, to_currency_code, rate::text as rate, date
         from ${EXCHANGE_RATES}
        where tenant_id = ?
          and organization_id = ?
          and deleted_at is null
          and is_active = true
          and (
            (from_currency_code in (${placeholders}) and to_currency_code = ?)
            or (to_currency_code in (${placeholders}) and from_currency_code = ?)
          )
        order by date desc`, [scope.tenantId, scope.organizationId, ...currencies, baseCurrency, ...currencies, baseCurrency]);
        return normalizeLocalFxRates(rows);
    }
    catch {
        return [];
    }
}
export async function loadRevenueWaterfall(em, container, scope) {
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
    const orders = await em.getConnection().execute(`select id::text as id, status, currency_code, exchange_rate::text as exchange_rate,
            grand_total_gross_amount::text as grand_total_gross_amount,
            grand_total_net_amount::text as grand_total_net_amount,
            refunded_total_amount::text as refunded_total_amount,
            placed_at
       from ${SALES_ORDERS}
      where tenant_id = ? and organization_id = ? and deleted_at is null
      order by placed_at desc
      limit 500`, [scope.tenantId, scope.organizationId]);
    let memos = [];
    try {
        memos = await em.getConnection().execute(`select order_id::text as order_id, status, coalesce(grand_total_gross_amount, grand_total_net_amount, 0)::text as total
         from ${SALES_CREDIT_MEMOS}
        where tenant_id = ? and organization_id = ? and deleted_at is null`, [scope.tenantId, scope.organizationId]);
    }
    catch {
        memos = [];
    }
    let returns = [];
    try {
        returns = await em.getConnection().execute(`select order_id::text as order_id, coalesce(grand_total_gross_amount, grand_total_net_amount, 0)::text as total
         from ${SALES_RETURNS}
        where tenant_id = ? and organization_id = ? and deleted_at is null`, [scope.tenantId, scope.organizationId]);
    }
    catch {
        returns = [];
    }
    const memoByOrder = new Map();
    for (const memo of memos) {
        if (!isPostedCreditMemoStatus(memo.status))
            continue;
        memoByOrder.set(memo.order_id, (memoByOrder.get(memo.order_id) ?? 0) + money(memo.total));
    }
    const returnByOrder = new Map();
    for (const row of returns) {
        returnByOrder.set(row.order_id, (returnByOrder.get(row.order_id) ?? 0) + money(row.total));
    }
    const neededCurrencies = [...new Set(orders
            .filter((order) => needsHistoricalFxLookup(order.currency_code, baseCurrency, order.exchange_rate))
            .map((order) => order.currency_code)
            .filter((currency) => Boolean(currency)))];
    const localRates = await loadLocalExchangeRates(em, scope, neededCurrencies, baseCurrency);
    let gross = 0;
    let cancelled = 0;
    let returnTotal = 0;
    let creditMemoTotal = 0;
    let fxEstimatedCount = 0;
    const details = [];
    for (const order of orders) {
        const original = money(order.grand_total_gross_amount) || money(order.grand_total_net_amount);
        const sameCurrency = !order.currency_code || order.currency_code === baseCurrency;
        const historical = needsHistoricalFxLookup(order.currency_code, baseCurrency, order.exchange_rate)
            ? pickLocalHistoricalRate(localRates, order.currency_code ?? baseCurrency, baseCurrency, order.placed_at)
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
