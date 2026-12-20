/**
 * True Net Paid Revenue from a sales order's money columns.
 *
 * Gross placed is what Klaviyo-style reports inflate. Net paid subtracts refunds and drops cancelled
 * orders, which is the number a finance team will recognise.
 */
export type RevenueMode = 'net_paid' | 'gross_placed';
export type OrderMoney = {
    status?: string | null;
    grandTotalGross?: string | number | null;
    grandTotalNet?: string | number | null;
    paidTotal?: string | number | null;
    refundedTotal?: string | number | null;
    /** Posted credit-memo total. Draft and void memos must already be excluded by the caller. */
    creditMemoTotal?: string | number | null;
    /** Completed sales-return total. */
    returnTotal?: string | number | null;
};
export type FxSource = 'order' | 'historical' | 'estimated';
export type FxResolution = {
    rate: number | null;
    source: FxSource;
    fxEstimated: boolean;
};
const IGNORED_CREDIT_MEMO_STATUSES = new Set(['draft', 'void', 'voided', 'cancelled', 'canceled']);
export function isPostedCreditMemoStatus(status: string | null | undefined): boolean {
    const value = (status ?? '').trim().toLowerCase();
    if (!value)
        return true;
    return !IGNORED_CREDIT_MEMO_STATUSES.has(value);
}
/**
 * Historical FX cascade: order.exchangeRate, then a rate looked up for the order date, then an
 * estimated fallback that the UI must flag. Reports never silently pick today's rate.
 */
export function resolveHistoricalFx(input: {
    orderRate?: string | number | null;
    historicalRate?: string | number | null;
    estimatedRate?: string | number | null;
}): FxResolution {
    const order = money(input.orderRate);
    if (order > 0)
        return { rate: order, source: 'order', fxEstimated: false };
    const historical = money(input.historicalRate);
    if (historical > 0)
        return { rate: historical, source: 'historical', fxEstimated: false };
    const estimated = money(input.estimatedRate);
    if (estimated > 0)
        return { rate: estimated, source: 'estimated', fxEstimated: true };
    return { rate: null, source: 'estimated', fxEstimated: true };
}
function money(value: string | number | null | undefined): number {
    if (typeof value === 'number')
        return Number.isFinite(value) ? value : 0;
    if (typeof value !== 'string' || value.trim() === '')
        return 0;
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
}
export function isCancelledStatus(status: string | null | undefined): boolean {
    const value = (status ?? '').toLowerCase();
    return value === 'cancelled' || value === 'canceled';
}
export function orderRevenue(order: OrderMoney, mode: RevenueMode): {
    gross: number;
    cancelled: number;
    refunded: number;
    netPaid: number;
    attributed: number;
} {
    const gross = money(order.grandTotalGross) || money(order.grandTotalNet);
    const refunded = Math.max(0, money(order.refundedTotal));
    const creditMemos = Math.max(0, money(order.creditMemoTotal));
    const returns = Math.max(0, money(order.returnTotal));
    /**
     * Refunds and posted credit memos describe the same money from two ledgers. Subtracting both
     * would understate net paid, so the larger of the two is the deduction. Returns stay separate
     * when they are not already inside refundedTotal.
     */
    const deducted = Math.max(refunded, creditMemos, returns);
    const cancelled = isCancelledStatus(order.status) ? gross : 0;
    const paid = money(order.paidTotal);
    const netBase = paid > 0 ? paid : money(order.grandTotalNet) || gross;
    const netPaid = cancelled > 0 ? 0 : Math.max(0, netBase - deducted);
    return {
        gross,
        cancelled,
        refunded: cancelled > 0 ? 0 : deducted,
        netPaid,
        attributed: mode === 'gross_placed' ? (cancelled > 0 ? 0 : gross) : netPaid,
    };
}
export type WaterfallInput = {
    gross: number;
    cancelled: number;
    returns: number;
    creditMemos: number;
};
export function trueNetPaidWaterfall(input: WaterfallInput): {
    gross: number;
    cancelled: number;
    returns: number;
    creditMemos: number;
    deducted: number;
    netPaid: number;
} {
    const deducted = Math.max(0, input.cancelled) + Math.max(input.returns, input.creditMemos);
    return {
        gross: input.gross,
        cancelled: input.cancelled,
        returns: input.returns,
        creditMemos: input.creditMemos,
        deducted,
        netPaid: Math.max(0, input.gross - deducted),
    };
}
export function convertAmount(amount: number, rate: number | null | undefined): number | null {
    if (!Number.isFinite(amount))
        return null;
    if (rate === null || rate === undefined)
        return amount;
    if (!Number.isFinite(rate) || rate <= 0)
        return null;
    return Math.round(amount * rate * 100) / 100;
}
