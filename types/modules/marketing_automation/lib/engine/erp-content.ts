/**
 * Live ERP Connected Content rendering helpers.
 *
 * Preview and send both receive already-resolved records. This file never
 * queries the database and never emits raw `{{...}}` tokens.
 */
export type ErpFallbackMode = 'hide' | 'fallback' | 'skip_email';
export type ErpQuotePreview = {
    quoteNumber: string;
    validUntil: string | null;
    currencyCode: string;
    netTotal: string;
    grossTotal: string;
    lines: Array<{
        title: string;
        quantity: number;
        amount: string;
    }>;
    acceptUrl: string | null;
};
export type ErpInvoicePreview = {
    invoiceNumber: string;
    dueDate: string | null;
    outstanding: string;
    currencyCode: string;
    overdue: boolean;
};
export type ErpShipmentPreview = {
    carrier: string;
    trackingNumber: string | null;
    status: 'shipped' | 'in_transit' | 'delivered';
    trackingUrl: string | null;
};
export type ErpRecurringPreview = {
    nextInvoiceOn: string;
    frequency: string;
    amount: string;
    currencyCode: string;
    products: string[];
};
export type ErpCatalogPreview = {
    title: string;
    price: string;
    availability: string;
    imageUrl: string | null;
};
export const SAMPLE_ERP_QUOTE: ErpQuotePreview = {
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
export const SAMPLE_ERP_INVOICE: ErpInvoicePreview = {
    invoiceNumber: 'FV/2026/11/042',
    dueDate: '2026-12-01',
    outstanding: '8400.00',
    currencyCode: 'PLN',
    overdue: true,
};
export const SAMPLE_ERP_SHIPMENT: ErpShipmentPreview = {
    carrier: 'DHL',
    trackingNumber: 'JD014600003PL',
    status: 'in_transit',
    trackingUrl: 'https://www.dhl.com/track',
};
export const SAMPLE_ERP_RECURRING: ErpRecurringPreview = {
    nextInvoiceOn: '2027-01-01',
    frequency: 'monthly',
    amount: '1290.00',
    currencyCode: 'PLN',
    products: ['Care plan', 'Priority support'],
};
export const SAMPLE_ERP_CATALOG: ErpCatalogPreview = {
    title: 'Industrial controller X4',
    price: '2400.00 PLN',
    availability: 'In stock',
    imageUrl: null,
};
export function erpBlockHasData(kind: string, data: unknown): boolean {
    if (!data || typeof data !== 'object')
        return false;
    if (kind === 'erp_quote_summary')
        return Boolean((data as ErpQuotePreview).quoteNumber);
    if (kind === 'erp_invoice_status')
        return Boolean((data as ErpInvoicePreview).invoiceNumber);
    if (kind === 'erp_shipment_tracking')
        return Boolean((data as ErpShipmentPreview).carrier);
    if (kind === 'erp_recurring_order')
        return Boolean((data as ErpRecurringPreview).nextInvoiceOn);
    if (kind === 'erp_catalog_live_sku')
        return Boolean((data as ErpCatalogPreview).title);
    return false;
}
