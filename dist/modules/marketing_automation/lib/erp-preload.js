import { hasCatalog, hasSales } from "./capabilities.js";
import { SAMPLE_ERP_CATALOG, SAMPLE_ERP_INVOICE, SAMPLE_ERP_QUOTE, SAMPLE_ERP_RECURRING, SAMPLE_ERP_SHIPMENT, } from "./engine/erp-content.js";
import { loadCatalogSku, loadLatestInvoiceForCustomers, loadLatestShipmentsForCustomers, loadOpenQuotesForCustomers, loadOrderLinesForRecurrence, loadQuoteLines, loadRecurrencesForCustomers, } from "./external/sales-docs.js";
export const ERP_PRELOAD_BATCH = 150;
function asString(value) {
    return value == null ? '' : String(value);
}
export async function preloadErpForCustomers(em, scope, customerIds) {
    const out = new Map();
    for (const id of customerIds)
        out.set(id, {});
    if (customerIds.length === 0)
        return out;
    const sales = await hasSales(em);
    if (sales) {
        for (let offset = 0; offset < customerIds.length; offset += ERP_PRELOAD_BATCH) {
            const batch = customerIds.slice(offset, offset + ERP_PRELOAD_BATCH);
            const [quotes, invoices, shipments, recurrences] = await Promise.all([
                loadOpenQuotesForCustomers(em, scope, batch),
                loadLatestInvoiceForCustomers(em, scope, batch),
                loadLatestShipmentsForCustomers(em, scope, batch),
                loadRecurrencesForCustomers(em, scope, batch),
            ]);
            const quoteSeen = new Set();
            for (const quote of quotes) {
                const customerId = asString(quote.customer_entity_id);
                if (!customerId || quoteSeen.has(customerId))
                    continue;
                quoteSeen.add(customerId);
                const lines = await loadQuoteLines(em, scope, asString(quote.id));
                const payload = out.get(customerId) ?? {};
                payload.quote = {
                    quoteNumber: asString(quote.quote_number),
                    validUntil: quote.valid_until ? new Date(String(quote.valid_until)).toISOString().slice(0, 10) : null,
                    currencyCode: asString(quote.currency_code),
                    netTotal: asString(quote.grand_total_net_amount),
                    grossTotal: asString(quote.grand_total_gross_amount),
                    lines: lines.slice(0, 5).map((line) => ({
                        title: asString(line.name) || 'Item',
                        quantity: Number(line.quantity ?? 1),
                        amount: asString(line.grand_total_net_amount),
                    })),
                    acceptUrl: quote.acceptance_token ? `/quotes/accept/${asString(quote.acceptance_token)}` : null,
                };
                out.set(customerId, payload);
            }
            const invoiceSeen = new Set();
            for (const invoice of invoices) {
                const customerId = asString(invoice.customer_entity_id);
                if (!customerId || invoiceSeen.has(customerId))
                    continue;
                invoiceSeen.add(customerId);
                const payload = out.get(customerId) ?? {};
                const due = invoice.due_date ? new Date(String(invoice.due_date)) : null;
                payload.invoice = {
                    invoiceNumber: asString(invoice.invoice_number),
                    dueDate: due ? due.toISOString().slice(0, 10) : null,
                    outstanding: asString(invoice.outstanding_amount),
                    currencyCode: asString(invoice.currency_code),
                    overdue: Boolean(due && due.getTime() < Date.now() && Number(invoice.outstanding_amount) > 0),
                };
                out.set(customerId, payload);
            }
            const shipmentSeen = new Set();
            for (const shipment of shipments) {
                const customerId = asString(shipment.customer_entity_id);
                if (!customerId || shipmentSeen.has(customerId))
                    continue;
                shipmentSeen.add(customerId);
                const tracking = Array.isArray(shipment.tracking_numbers) ? String(shipment.tracking_numbers[0] ?? '') : '';
                const payload = out.get(customerId) ?? {};
                payload.shipment = {
                    carrier: asString(shipment.carrier_name) || 'Carrier',
                    trackingNumber: tracking || null,
                    status: shipment.delivered_at ? 'delivered' : shipment.shipped_at ? 'in_transit' : 'shipped',
                    trackingUrl: tracking ? `https://www.google.com/search?q=${encodeURIComponent(tracking)}` : null,
                };
                out.set(customerId, payload);
            }
            const recurrenceSeen = new Set();
            for (const recurrence of recurrences) {
                const customerId = asString(recurrence.customer_entity_id);
                if (!customerId || recurrenceSeen.has(customerId))
                    continue;
                recurrenceSeen.add(customerId);
                const lines = await loadOrderLinesForRecurrence(em, scope, asString(recurrence.order_id));
                const payload = out.get(customerId) ?? {};
                payload.recurring = {
                    nextInvoiceOn: asString(recurrence.next_invoice_on),
                    frequency: asString(recurrence.frequency),
                    amount: asString(recurrence.grand_total_gross_amount),
                    currencyCode: asString(recurrence.currency_code),
                    products: lines.map((line) => asString(line.name)).filter(Boolean),
                };
                out.set(customerId, payload);
            }
        }
    }
    return out;
}
export async function previewErpBlock(em, scope, input) {
    if (input.simulator === 'fallback' || !input.customerId) {
        if (input.simulator === 'sample' || !input.customerId) {
            if (input.kind === 'erp_quote_summary')
                return { data: SAMPLE_ERP_QUOTE, fallback: false };
            if (input.kind === 'erp_invoice_status')
                return { data: SAMPLE_ERP_INVOICE, fallback: false };
            if (input.kind === 'erp_shipment_tracking')
                return { data: SAMPLE_ERP_SHIPMENT, fallback: false };
            if (input.kind === 'erp_recurring_order')
                return { data: SAMPLE_ERP_RECURRING, fallback: false };
            return { data: SAMPLE_ERP_CATALOG, fallback: false };
        }
        return { data: null, fallback: true };
    }
    if (input.kind === 'erp_catalog_live_sku' && input.productId && await hasCatalog(em)) {
        const row = await loadCatalogSku(em, scope, input.productId);
        if (!row)
            return { data: null, fallback: true };
        return {
            data: {
                title: asString(row.name),
                price: `${asString(row.gross_amount)} ${asString(row.currency_code)}`.trim(),
                availability: 'In stock',
                imageUrl: null,
            },
            fallback: false,
        };
    }
    const map = await preloadErpForCustomers(em, scope, [input.customerId]);
    const payload = map.get(input.customerId) ?? {};
    if (input.kind === 'erp_quote_summary')
        return { data: payload.quote ?? null, fallback: !payload.quote };
    if (input.kind === 'erp_invoice_status')
        return { data: payload.invoice ?? null, fallback: !payload.invoice };
    if (input.kind === 'erp_shipment_tracking')
        return { data: payload.shipment ?? null, fallback: !payload.shipment };
    if (input.kind === 'erp_recurring_order')
        return { data: payload.recurring ?? null, fallback: !payload.recurring };
    return { data: null, fallback: true };
}
export function applyErpFallback(mode, fallbackText) {
    if (mode === 'skip_email')
        return { hide: true, skip: true, text: null };
    if (mode === 'fallback')
        return { hide: false, skip: false, text: fallbackText?.trim() || null };
    return { hide: true, skip: false, text: null };
}
