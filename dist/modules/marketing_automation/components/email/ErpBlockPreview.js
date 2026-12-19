'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { useT } from "@open-mercato/shared/lib/i18n/context";
function money(amount, currency) {
    const value = Number(amount);
    if (!Number.isFinite(value))
        return `${amount} ${currency}`.trim();
    try {
        return new Intl.NumberFormat(undefined, { style: 'currency', currency: currency || 'PLN' }).format(value);
    }
    catch {
        return `${amount} ${currency}`.trim();
    }
}
function formatDay(value) {
    if (!value)
        return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return value;
    return date.toLocaleDateString();
}
export function ErpBlockPreview({ kind, preview }) {
    const t = useT();
    if (!preview) {
        return _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.v09.erp.loading', 'Loading ERP preview…') });
    }
    if (preview.fallback || !preview.data) {
        return _jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.v09.erp.fallback', 'No ERP record for this contact. The block uses its fallback text.') });
    }
    if (kind === 'erp_quote_summary') {
        const quote = preview.data;
        return (_jsxs("div", { className: "space-y-1 text-xs", children: [_jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsx("span", { className: "font-medium", children: quote.quoteNumber }), quote.validUntil ? _jsxs(StatusBadge, { variant: "warning", children: [t('marketing_automation.v09.erp.validUntil', 'Valid until'), " ", formatDay(quote.validUntil)] }) : null] }), quote.lines.map((line) => (_jsxs("div", { className: "flex justify-between gap-2", children: [_jsxs("span", { children: [line.title, " \u00B7 ", line.quantity] }), _jsx("span", { children: money(line.amount, quote.currencyCode) })] }, `${line.title}-${line.quantity}`))), _jsxs("div", { children: [t('marketing_automation.v09.erp.netTotal', 'Net total'), ": ", money(quote.netTotal, quote.currencyCode)] }), _jsxs("div", { children: [t('marketing_automation.v09.erp.grossTotal', 'Gross total'), ": ", money(quote.grossTotal, quote.currencyCode)] })] }));
    }
    if (kind === 'erp_invoice_status') {
        const invoice = preview.data;
        return (_jsxs("div", { className: "space-y-1 text-xs", children: [_jsxs("div", { className: "flex items-center justify-between gap-2", children: [_jsx("span", { className: "font-medium", children: invoice.invoiceNumber }), _jsx(StatusBadge, { variant: invoice.overdue ? 'error' : 'warning', children: invoice.overdue ? t('marketing_automation.v09.erp.overdue', 'Overdue') : t('marketing_automation.v09.erp.due', 'Due') })] }), _jsxs("div", { children: [t('marketing_automation.v09.erp.dueDate', 'Due date'), ": ", formatDay(invoice.dueDate)] }), _jsxs("div", { children: [t('marketing_automation.v09.erp.outstanding', 'Outstanding'), ": ", money(invoice.outstanding, invoice.currencyCode)] })] }));
    }
    if (kind === 'erp_shipment_tracking') {
        const shipment = preview.data;
        const statusLabel = shipment.status === 'delivered'
            ? t('marketing_automation.v09.erp.delivered', 'Delivered')
            : shipment.status === 'in_transit'
                ? t('marketing_automation.v09.erp.inTransit', 'In transit')
                : t('marketing_automation.v09.erp.shipped', 'Shipped');
        return (_jsxs("div", { className: "space-y-1 text-xs", children: [_jsx("div", { className: "font-medium", children: shipment.carrier }), shipment.trackingNumber ? _jsx("div", { children: shipment.trackingNumber }) : null, _jsx(StatusBadge, { variant: "neutral", children: statusLabel })] }));
    }
    if (kind === 'erp_recurring_order') {
        const recurring = preview.data;
        return (_jsxs("div", { className: "space-y-1 text-xs", children: [_jsxs("div", { className: "font-medium", children: [t('marketing_automation.v09.erp.nextRenewal', 'Next renewal'), ": ", formatDay(recurring.nextInvoiceOn)] }), _jsxs("div", { children: [recurring.frequency, " \u00B7 ", money(recurring.amount, recurring.currencyCode)] }), _jsx("div", { children: recurring.products.join(', ') })] }));
    }
    const catalog = preview.data;
    return (_jsxs("div", { className: "space-y-1 text-xs", children: [_jsx("div", { className: "font-medium", children: catalog.title }), _jsx("div", { children: catalog.price }), _jsx(StatusBadge, { variant: "success", children: catalog.availability })] }));
}
