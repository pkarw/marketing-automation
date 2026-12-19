export const SAMPLE_ERP_QUOTE = {
    quoteNumber: 'Q-2026-0412',
    validUntil: '2026-12-21',
    currencyCode: 'PLN',
    netTotal: '7200.00',
    grossTotal: '8856.00',
    lines: [
        { title: 'Industrial controller X4', quantity: 2, amount: '4800.00' },
        { title: 'IO-8 expansion module', quantity: 4, amount: '2400.00' },
    ],
    acceptUrl: 'https://portal.example/quotes/accept',
};
export const SAMPLE_ERP_INVOICE = {
    invoiceNumber: 'FV/2026/11/042',
    dueDate: '2026-12-01',
    outstanding: '8400.00',
    currencyCode: 'PLN',
    overdue: true,
};
export const SAMPLE_ERP_SHIPMENT = {
    carrier: 'DHL',
    trackingNumber: 'JD014600003PL',
    status: 'in_transit',
    trackingUrl: 'https://www.dhl.com/track',
};
export const SAMPLE_ERP_RECURRING = {
    nextInvoiceOn: '2027-01-01',
    frequency: 'monthly',
    amount: '1290.00',
    currencyCode: 'PLN',
    products: ['Care plan', 'Priority support'],
};
export const SAMPLE_ERP_CATALOG = {
    title: 'Industrial controller X4',
    price: '2400.00 PLN',
    availability: 'In stock',
    imageUrl: null,
};
export function erpBlockHasData(kind, data) {
    if (!data || typeof data !== 'object')
        return false;
    if (kind === 'erp_quote_summary')
        return Boolean(data.quoteNumber);
    if (kind === 'erp_invoice_status')
        return Boolean(data.invoiceNumber);
    if (kind === 'erp_shipment_tracking')
        return Boolean(data.carrier);
    if (kind === 'erp_recurring_order')
        return Boolean(data.nextInvoiceOn);
    if (kind === 'erp_catalog_live_sku')
        return Boolean(data.title);
    return false;
}
