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
    const cancelled = isCancelledStatus(order.status) ? gross : 0;
    const paid = money(order.paidTotal);
    const netBase = paid > 0 ? paid : money(order.grandTotalNet) || gross;
    const netPaid = cancelled > 0 ? 0 : Math.max(0, netBase - refunded);
    return {
        gross,
        cancelled,
        refunded: cancelled > 0 ? 0 : refunded,
        netPaid,
        attributed: mode === 'gross_placed' ? (cancelled > 0 ? 0 : gross) : netPaid,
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
