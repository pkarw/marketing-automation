'use client';
import * as React from "react";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import type { ErpCatalogPreview, ErpInvoicePreview, ErpQuotePreview, ErpRecurringPreview, ErpShipmentPreview, } from "../../lib/engine/erp-content.js";
export type ErpPreviewResult = {
    data: unknown;
    fallback: boolean;
};
function money(amount: string, currency: string): string {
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
function formatDay(value: string | null | undefined): string {
    if (!value)
        return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime()))
        return value;
    return date.toLocaleDateString();
}
export function ErpBlockPreview({ kind, preview }: {
    kind: string;
    preview: ErpPreviewResult | null;
}) {
    const t = useT();
    if (!preview) {
        return <div className="text-xs text-muted-foreground">{t('marketing_automation.v09.erp.loading', 'Loading ERP preview…')}</div>;
    }
    if (preview.fallback || !preview.data) {
        return <div className="text-xs text-muted-foreground">{t('marketing_automation.v09.erp.fallback', 'No ERP record for this contact. The block uses its fallback text.')}</div>;
    }
    if (kind === 'erp_quote_summary') {
        const quote = preview.data as ErpQuotePreview;
        return (<div className="space-y-1 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium">{quote.quoteNumber}</span>
          {quote.validUntil ? <StatusBadge variant="warning">{t('marketing_automation.v09.erp.validUntil', 'Valid until')} {formatDay(quote.validUntil)}</StatusBadge> : null}
        </div>
        {quote.lines.map((line) => (<div key={`${line.title}-${line.quantity}`} className="flex justify-between gap-2">
            <span>{line.title} · {line.quantity}</span>
            <span>{money(line.amount, quote.currencyCode)}</span>
          </div>))}
        <div>{t('marketing_automation.v09.erp.netTotal', 'Net total')}: {money(quote.netTotal, quote.currencyCode)}</div>
        <div>{t('marketing_automation.v09.erp.grossTotal', 'Gross total')}: {money(quote.grossTotal, quote.currencyCode)}</div>
      </div>);
    }
    if (kind === 'erp_invoice_status') {
        const invoice = preview.data as ErpInvoicePreview;
        return (<div className="space-y-1 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium">{invoice.invoiceNumber}</span>
          <StatusBadge variant={invoice.overdue ? 'error' : 'warning'}>
            {invoice.overdue ? t('marketing_automation.v09.erp.overdue', 'Overdue') : t('marketing_automation.v09.erp.due', 'Due')}
          </StatusBadge>
        </div>
        <div>{t('marketing_automation.v09.erp.dueDate', 'Due date')}: {formatDay(invoice.dueDate)}</div>
        <div>{t('marketing_automation.v09.erp.outstanding', 'Outstanding')}: {money(invoice.outstanding, invoice.currencyCode)}</div>
      </div>);
    }
    if (kind === 'erp_shipment_tracking') {
        const shipment = preview.data as ErpShipmentPreview;
        const statusLabel = shipment.status === 'delivered'
            ? t('marketing_automation.v09.erp.delivered', 'Delivered')
            : shipment.status === 'in_transit'
                ? t('marketing_automation.v09.erp.inTransit', 'In transit')
                : t('marketing_automation.v09.erp.shipped', 'Shipped');
        return (<div className="space-y-1 text-xs">
        <div className="font-medium">{shipment.carrier}</div>
        {shipment.trackingNumber ? <div>{shipment.trackingNumber}</div> : null}
        <StatusBadge variant="neutral">{statusLabel}</StatusBadge>
      </div>);
    }
    if (kind === 'erp_recurring_order') {
        const recurring = preview.data as ErpRecurringPreview;
        return (<div className="space-y-1 text-xs">
        <div className="font-medium">{t('marketing_automation.v09.erp.nextRenewal', 'Next renewal')}: {formatDay(recurring.nextInvoiceOn)}</div>
        <div>{recurring.frequency} · {money(recurring.amount, recurring.currencyCode)}</div>
        <div>{recurring.products.join(', ')}</div>
      </div>);
    }
    const catalog = preview.data as ErpCatalogPreview;
    return (<div className="space-y-1 text-xs">
      <div className="font-medium">{catalog.title}</div>
      <div>{catalog.price}</div>
      <StatusBadge variant="success">{catalog.availability}</StatusBadge>
    </div>);
}
