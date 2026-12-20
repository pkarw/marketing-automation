const IGNORED_CREDIT_MEMO_STATUSES = new Set(['draft', 'void', 'voided', 'cancelled', 'canceled']);
export function isPostedCreditMemoStatus(status) {
    const value = (status ?? '').trim().toLowerCase();
    if (!value)
        return true;
    return !IGNORED_CREDIT_MEMO_STATUSES.has(value);
}
/**
 * Historical FX cascade: order.exchangeRate, then a rate looked up for the order date, then an
 * estimated fallback that the UI must flag. Reports never silently pick today's rate.
 */
export function resolveHistoricalFx(input) {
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
function money(value) {
    if (typeof value === 'number')
        return Number.isFinite(value) ? value : 0;
    if (typeof value !== 'string' || value.trim() === '')
        return 0;
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
}
export function isCancelledStatus(status) {
    const value = (status ?? '').toLowerCase();
    return value === 'cancelled' || value === 'canceled';
}
export function orderRevenue(order, mode) {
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
export function trueNetPaidWaterfall(input) {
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
export function convertAmount(amount, rate) {
    if (!Number.isFinite(amount))
        return null;
    if (rate === null || rate === undefined)
        return amount;
    if (!Number.isFinite(rate) || rate <= 0)
        return null;
    return Math.round(amount * rate * 100) / 100;
}
