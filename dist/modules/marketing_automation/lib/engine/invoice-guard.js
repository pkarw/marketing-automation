/**
 * Overdue Invoice Guard — pure decision rules.
 *
 * `sales_invoices` has no customer column. Callers resolve the owner through
 * `order_id -> sales_orders.customer_entity_id` before these functions run.
 * Free-standing invoices (`order_id` null) never reach this file.
 */
export const DEFAULT_INVOICE_GUARD = {
    enabled: false,
    graceDays: 7,
    minAmount: 100,
    entityScope: 'company_and_contacts',
    action: 'pause_until_paid',
    allowQuoteFollowup: false,
};
export function daysPastDue(dueDate, now) {
    return Math.floor((now.getTime() - dueDate.getTime()) / 86400000);
}
export function invoiceIsOverdue(input) {
    if (input.deletedAt)
        return false;
    if (!input.dueDate)
        return false;
    if (!(input.outstandingAmount > 0))
        return false;
    return daysPastDue(input.dueDate, input.now) >= input.graceDays;
}
export function invoiceMeetsAmountThreshold(outstandingBaseAmount, minAmount) {
    return outstandingBaseAmount + 1e-9 >= minAmount;
}
export function guardAppliesToSend(input) {
    if (input.transactional)
        return false;
    if (input.dunningJourney || input.campaignOverride === 'dunning_bypass')
        return false;
    if (input.quoteFollowup && input.allowQuoteFollowup)
        return false;
    if (input.campaignOverride === 'force')
        return input.promotional;
    if (!input.policyEnabled)
        return false;
    return input.promotional;
}
export function summarizeOverdue(invoices) {
    return {
        count: invoices.length,
        totalBaseAmount: invoices.reduce((sum, row) => sum + row.outstandingBaseAmount, 0),
    };
}
export function explainInvoiceGuard(input) {
    const who = input.companyName?.trim() || 'this customer';
    const parts = input.invoices.map((row) => `${row.invoiceNumber}: ${row.daysOverdue} days overdue, ${row.outstandingBaseAmount.toFixed(2)}`);
    const resume = input.action === 'pause_until_paid'
        ? ' Sending resumes automatically after the outstanding balance is cleared.'
        : input.action === 'skip_step'
            ? ' The promotional step is skipped.'
            : ' The journey exits immediately.';
    return `Promotional message held by Overdue Invoice Guard — ${who} has ${input.invoices.length} overdue invoice(s) (${parts.join('; ')}).${resume}`;
}
