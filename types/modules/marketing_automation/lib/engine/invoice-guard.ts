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
    entityScope: 'company_and_contacts' as const,
    action: 'pause_until_paid' as const,
    allowQuoteFollowup: false,
};
export type InvoiceGuardAction = 'pause_until_paid' | 'skip_step' | 'exit_journey';
export type InvoiceGuardEntityScope = 'company_and_contacts' | 'person_only';
export type InvoiceGuardCampaignOverride = 'inherit' | 'force' | 'dunning_bypass';
export type InvoiceGuardPolicy = {
    enabled: boolean;
    graceDays: number;
    minAmount: number;
    entityScope: InvoiceGuardEntityScope;
    action: InvoiceGuardAction;
    allowQuoteFollowup: boolean;
};
export type OverdueInvoiceFact = {
    invoiceId: string;
    invoiceNumber: string;
    dueDate: Date;
    outstandingAmount: number;
    currencyCode: string;
    outstandingBaseAmount: number;
    daysOverdue: number;
};
export function daysPastDue(dueDate: Date, now: Date): number {
    return Math.floor((now.getTime() - dueDate.getTime()) / 86400000);
}
export function invoiceIsOverdue(input: {
    outstandingAmount: number;
    dueDate: Date | null;
    deletedAt?: Date | null;
    now: Date;
    graceDays: number;
}): boolean {
    if (input.deletedAt)
        return false;
    if (!input.dueDate)
        return false;
    if (!(input.outstandingAmount > 0))
        return false;
    return daysPastDue(input.dueDate, input.now) >= input.graceDays;
}
export function invoiceMeetsAmountThreshold(outstandingBaseAmount: number, minAmount: number): boolean {
    return outstandingBaseAmount + 1e-9 >= minAmount;
}
export function guardAppliesToSend(input: {
    policyEnabled: boolean;
    campaignOverride: InvoiceGuardCampaignOverride;
    promotional: boolean;
    transactional: boolean;
    dunningJourney: boolean;
    quoteFollowup: boolean;
    allowQuoteFollowup: boolean;
}): boolean {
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
export function summarizeOverdue(invoices: OverdueInvoiceFact[]): {
    count: number;
    totalBaseAmount: number;
} {
    return {
        count: invoices.length,
        totalBaseAmount: invoices.reduce((sum, row) => sum + row.outstandingBaseAmount, 0),
    };
}
export function explainInvoiceGuard(input: {
    companyName: string | null;
    invoices: OverdueInvoiceFact[];
    action: InvoiceGuardAction;
}): string {
    const who = input.companyName?.trim() || 'this customer';
    const parts = input.invoices.map((row) => `${row.invoiceNumber}: ${row.daysOverdue} days overdue, ${row.outstandingBaseAmount.toFixed(2)}`);
    const resume = input.action === 'pause_until_paid'
        ? ' Sending resumes automatically after the outstanding balance is cleared.'
        : input.action === 'skip_step'
            ? ' The promotional step is skipped.'
            : ' The journey exits immediately.';
    return `Promotional message held by Overdue Invoice Guard — ${who} has ${input.invoices.length} overdue invoice(s) (${parts.join('; ')}).${resume}`;
}
