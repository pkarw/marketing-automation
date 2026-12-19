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
};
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
export function convertAmount(amount: number, rate: number | null | undefined): number | null {
    if (!Number.isFinite(amount))
        return null;
    if (rate === null || rate === undefined)
        return amount;
    if (!Number.isFinite(rate) || rate <= 0)
        return null;
    return Math.round(amount * rate * 100) / 100;
}
