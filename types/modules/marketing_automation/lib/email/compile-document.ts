import { escapeText } from "../html-escape.js";
import type { BrandKit, EmailBlock, EmailDocumentV1, EmailLocale, EmailSection } from "./schema.js";
import { DEFAULT_BRAND_KIT } from "./schema.js";
import { blockVisibleFor } from "../engine/visibility.js";
import { SAMPLE_CART_LINES } from "../engine/cart-summary.js";
import { SAMPLE_ERP_CATALOG, SAMPLE_ERP_INVOICE, SAMPLE_ERP_QUOTE, SAMPLE_ERP_RECURRING, SAMPLE_ERP_SHIPMENT, } from "../engine/erp-content.js";
/**
 * Table HTML for one block document.
 *
 * No MJML and no native addon: the output has to be the same string on every machine, and a
 * marketer's preview has to be the bytes a customer is sent. Placeholders (`{{customer.name}}`,
 * `{{unsubscribeUrl}}`) are left intact for `lib/interpolate.ts`. Everything else a person typed
 * is escaped, and a URL that is not http(s), mailto, or a placeholder is dropped.
 */
const PLACEHOLDER = /\{\{[^{}]+\}\}/g;
const FONT_STACK: Record<string, string> = {
    inter: "Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif",
    georgia: 'Georgia, Times, serif',
    'system-sans': "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
    merriweather: 'Merriweather, Georgia, serif',
    helvetica: 'Helvetica, Arial, sans-serif',
};
const PAD: Record<string, number> = { none: 0, sm: 8, md: 16, lg: 32 };
export type UtmParams = {
    source: string;
    medium: string;
    campaign: string;
    content?: string;
    term?: string;
    preserveManual?: boolean;
};
export type CompilePersona = {
    segments?: string[];
    customerGroups?: string[];
    rfm?: string | null;
    locale?: string | null;
};
export type CompileCommerce = {
    couponCode?: string | null;
    couponExpiresAt?: string | null;
    cartLines?: Array<{
        title: string;
        quantity: number;
        unitPrice: string;
        imageUrl?: string | null;
        badge?: string | null;
        unavailable?: boolean;
    }>;
    cartTotal?: string | null;
    cartMoreCount?: number;
};
export type CompileInput = {
    document: EmailDocumentV1;
    brandKit?: BrandKit | null;
    /** Which locale's sections and HTML to compile. Resolution happens before this is called. */
    sections?: EmailSection[];
    bodyHtml?: string | null;
    utm?: UtmParams | null;
    preheader?: string | null;
    persona?: CompilePersona | null;
    commerce?: CompileCommerce | null;
    erp?: {
        quote?: typeof SAMPLE_ERP_QUOTE | null;
        invoice?: typeof SAMPLE_ERP_INVOICE | null;
        shipment?: typeof SAMPLE_ERP_SHIPMENT | null;
        recurring?: typeof SAMPLE_ERP_RECURRING | null;
        catalog?: typeof SAMPLE_ERP_CATALOG | null;
        simulator?: 'sample' | 'fallback';
    } | null;
};
export type CompileResult = {
    html: string;
    warnings: string[];
};
function preservePlaceholders(value: string): {
    text: string;
    tokens: string[];
} {
    const tokens: string[] = [];
    const text = value.replace(PLACEHOLDER, (match) => {
        const token = `\u0000${tokens.length}\u0000`;
        tokens.push(match);
        return token;
    });
    return { text, tokens };
}
function restorePlaceholders(value: string, tokens: string[]): string {
    return value.replace(/\u0000(\d+)\u0000/g, (_match, index: string) => tokens[Number(index)] ?? '');
}
/** Escape text while leaving `{{...}}` tokens exactly as the author wrote them. */
export function escapePreservingPlaceholders(value: string): string {
    const { text, tokens } = preservePlaceholders(value);
    return restorePlaceholders(escapeText(text), tokens);
}
function safeColor(value: string | undefined, fallback: string): string {
    if (!value)
        return fallback;
    const trimmed = value.trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(trimmed))
        return trimmed;
    if (/^[a-zA-Z]{1,20}$/.test(trimmed))
        return trimmed;
    return fallback;
}
/**
 * A URL an email may carry.
 *
 * `javascript:` and `data:` are refused outright. A placeholder (`{{ctaUrl}}` or a URL that
 * contains one) is kept, because interpolation has not run yet and the send path escapes the
 * substituted value. Unsubscribe and preference tokens are ordinary placeholders here; UTM
 * application is what refuses to rewrite them.
 */
export function safeHref(value: string | undefined | null): string | null {
    if (!value)
        return null;
    const trimmed = value.trim();
    if (!trimmed)
        return null;
    if (PLACEHOLDER.test(trimmed)) {
        PLACEHOLDER.lastIndex = 0;
        return trimmed;
    }
    PLACEHOLDER.lastIndex = 0;
    if (trimmed.startsWith('/') || trimmed.startsWith('#'))
        return trimmed;
    try {
        const url = new URL(trimmed);
        if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:')
            return trimmed;
    }
    catch {
        return null;
    }
    return null;
}
function fontStack(name: string | undefined, fallback: string): string {
    if (!name)
        return fallback;
    return FONT_STACK[name] ?? fallback;
}
function alignOf(block: EmailBlock, fallback: 'left' | 'center' | 'right' = 'left'): string {
    return block.styleOverrides?.align ?? fallback;
}
function padOf(value: string | undefined, fallback: number): number {
    if (!value)
        return fallback;
    return PAD[value] ?? fallback;
}
export function applyAutoUtm(html: string, utm: UtmParams, preserve: readonly string[] = []): string {
    const parts = [
        `utm_source=${encodeURIComponent(utm.source)}`,
        `utm_medium=${encodeURIComponent(utm.medium)}`,
        `utm_campaign=${encodeURIComponent(utm.campaign)}`,
    ];
    if (utm.content)
        parts.push(`utm_content=${encodeURIComponent(utm.content)}`);
    if (utm.term)
        parts.push(`utm_term=${encodeURIComponent(utm.term)}`);
    const query = parts.join('&');
    return html.replace(/href=(["'])(.*?)\1/g, (whole, quote: string, href: string) => {
        if (preserve.some((item) => item && href === item))
            return whole;
        if (href.includes('{{unsubscribeUrl}}') || href.includes('{{preferencesUrl}}'))
            return whole;
        if (/^(mailto:|tel:|#)/i.test(href))
            return whole;
        if (/unsubscribe|\/doi|one-click/i.test(href))
            return whole;
        if (!/^https?:\/\//i.test(href))
            return whole;
        const hash = href.indexOf('#');
        const base = hash >= 0 ? href.slice(0, hash) : href;
        const fragment = hash >= 0 ? href.slice(hash) : '';
        if (utm.preserveManual !== false && /[?&]utm_/i.test(base))
            return whole;
        const joiner = base.includes('?') ? '&' : '?';
        return `href=${quote}${base}${joiner}${query}${fragment}${quote}`;
    });
}
function buttonPadding(kit: BrandKit): string {
    const y = kit.buttonStyle.paddingY === 'sm' ? 8 : kit.buttonStyle.paddingY === 'lg' ? 16 : 12;
    return `${y}px 24px`;
}
function renderBlock(block: EmailBlock, kit: BrandKit, warnings: string[], input?: CompileInput): string {
    if (typeof block.type === 'string' && block.type.startsWith('custom:')) {
        warnings.push(`missing extension ${block.type}`);
        return `<tr data-block-id="${escapeText(block.id)}"><td>${escapeText(block.type)}</td></tr>`;
    }
    if (!blockVisibleFor(block.visibilityRule, input?.persona ?? null))
        return '';
    const align = alignOf(block, block.type === 'button' ? 'center' : 'left');
    const color = safeColor(block.styleOverrides?.textColor, kit.colors.text);
    const pad = block.styleOverrides?.paddingPx ?? padOf(block.styleOverrides?.paddingY, block.type === 'divider' ? 8 : 0);
    const bg = block.styleOverrides?.backgroundColor
        ? `background-color:${safeColor(block.styleOverrides.backgroundColor, 'transparent')};`
        : '';
    const fontSize = block.styleOverrides?.fontSizePx ?? kit.typography.baseFontSizePx;
    const family = fontStack(block.styleOverrides?.fontFamily, fontStack(kit.typography.bodyFont, FONT_STACK['system-sans']));
    const wrap = (inner: string) => `<tr data-block-id="${escapeText(block.id)}"><td style="padding:${pad}px 0;text-align:${align};${bg}color:${color};font-family:${family};font-size:${fontSize}px;line-height:1.5;">${inner}</td></tr>`;
    switch (block.type) {
        case 'heading': {
            const size = block.level === 'h1' ? 28 : block.level === 'h2' ? 22 : 18;
            return wrap(`<${block.level} style="margin:0;font-size:${size}px;line-height:1.3;font-weight:700;font-family:${fontStack(kit.typography.headingFont, FONT_STACK['system-sans'])};color:${color};">${escapePreservingPlaceholders(block.text)}</${block.level}>`);
        }
        case 'text':
            return wrap(escapePreservingPlaceholders(block.text).replace(/\n/g, '<br>'));
        case 'image': {
            const src = safeHref(block.src);
            if (!src) {
                warnings.push(`image ${block.id}: src is not a usable URL`);
                return '';
            }
            const width = block.width ? ` width="${block.width}"` : '';
            const img = `<img src="${escapeText(src)}" alt="${escapeText(block.alt)}"${width} style="max-width:100%;height:auto;border:0;display:inline-block;">`;
            const href = safeHref(block.href);
            return wrap(href ? `<a href="${escapeText(href)}">${img}</a>` : img);
        }
        case 'button': {
            const href = safeHref(block.href);
            if (!href) {
                warnings.push(`button ${block.id}: href is not a usable URL`);
                return '';
            }
            const radius = block.styleOverrides?.borderRadiusPx ?? kit.buttonStyle.borderRadiusPx;
            const weight = kit.buttonStyle.fontWeight === 'bold' ? 700 : kit.buttonStyle.fontWeight === 'medium' ? 500 : 600;
            return wrap(`<a href="${escapeText(href)}" style="display:inline-block;background:${safeColor(kit.colors.primary, '#111827')};color:#ffffff;text-decoration:none;border-radius:${radius}px;padding:${buttonPadding(kit)};font-weight:${weight};">${escapePreservingPlaceholders(block.label)}</a>`);
        }
        case 'product_card': {
            if (!block.title.trim())
                warnings.push(`product_card ${block.id}: title is empty; the card still renders`);
            const href = safeHref(block.ctaUrl);
            const image = block.imageUrl && safeHref(block.imageUrl)
                ? `<img src="${escapeText(safeHref(block.imageUrl) ?? '')}" alt="${escapeText(block.title)}" width="160" style="max-width:100%;height:auto;border:0;display:block;margin:0 auto 12px;">`
                : '';
            if (block.imageUrl && !safeHref(block.imageUrl))
                warnings.push(`product_card ${block.id}: image URL dropped`);
            const price = block.showPrice === false
                ? ''
                : `<p style="margin:8px 0;font-size:16px;">${escapePreservingPlaceholders(block.priceText)}${block.compareAtPriceText ? ` <span style="color:${safeColor(kit.colors.mutedText, '#6b7280')};text-decoration:line-through;">${escapePreservingPlaceholders(block.compareAtPriceText)}</span>` : ''}</p>`;
            const cta = href
                ? `<a href="${escapeText(href)}" style="display:inline-block;background:${safeColor(kit.colors.primary, '#111827')};color:#ffffff;text-decoration:none;border-radius:${kit.buttonStyle.borderRadiusPx}px;padding:${buttonPadding(kit)};">${escapePreservingPlaceholders(block.ctaLabel)}</a>`
                : '';
            if (!href)
                warnings.push(`product_card ${block.id}: call-to-action URL dropped`);
            return wrap(`${image}<p style="margin:0;font-size:18px;font-weight:700;">${escapePreservingPlaceholders(block.title)}</p>${price}${cta}`);
        }
        case 'coupon_code': {
            const code = input?.commerce?.couponCode ?? (block.source === 'static_code' ? block.staticCode : 'SAVE-8K4P9M');
            if (!code)
                return '';
            const expiry = block.showExpiry ? `<p style="margin:8px 0 0;font-size:13px;color:${safeColor(kit.colors.mutedText, '#6b7280')};">${escapeText(input?.commerce?.couponExpiresAt ?? 'Valid for 48 hours')}</p>` : '';
            const href = safeHref(block.autoApply ? `${block.ctaUrl}${block.ctaUrl.includes('?') ? '&' : '?'}code=${encodeURIComponent(code)}` : block.ctaUrl);
            const cta = block.showCta && href
                ? `<p style="margin:12px 0 0;"><a href="${escapeText(href)}" style="display:inline-block;background:${safeColor(kit.colors.primary, '#111827')};color:#ffffff;text-decoration:none;border-radius:${kit.buttonStyle.borderRadiusPx}px;padding:${buttonPadding(kit)};">${escapePreservingPlaceholders(block.ctaLabel)}</a></p>`
                : '';
            const border = block.frame === 'dashed' ? `2px dashed ${safeColor(kit.colors.primary, '#111827')}` : `1px solid ${safeColor(kit.colors.secondary, '#e5e7eb')}`;
            return wrap(`<div style="border:${border};padding:16px;text-align:center;"><p style="margin:0 0 8px;font-size:13px;letter-spacing:0.04em;">${escapePreservingPlaceholders(block.heading)}</p><p style="margin:0;font-size:22px;font-weight:700;">${escapeText(code)}</p>${expiry}${cta}</div>`);
        }
        case 'cart_summary': {
            const lines = input?.commerce?.cartLines ?? SAMPLE_CART_LINES.slice(0, block.maxItems).map((line) => ({ ...line, badge: null, unavailable: false }));
            if (lines.length === 0)
                return '';
            const visible = lines.slice(0, block.maxItems);
            const more = input?.commerce?.cartMoreCount ?? Math.max(0, (input?.commerce?.cartLines?.length ?? SAMPLE_CART_LINES.length) - visible.length);
            const rows = visible.map((line) => {
                const img = block.showThumbnails && line.imageUrl && safeHref(line.imageUrl)
                    ? `<img src="${escapeText(safeHref(line.imageUrl) ?? '')}" alt="" width="48" style="max-width:48px;height:auto;border:0;">`
                    : '';
                const price = block.showPrices ? `<td style="text-align:right;white-space:nowrap;">${escapeText(line.unitPrice)}</td>` : '';
                const badge = line.badge ? ` · ${escapeText(line.badge)}` : '';
                const unavailable = line.unavailable ? ' · Temporarily unavailable' : '';
                return `<tr><td style="padding:8px 0;">${img}</td><td style="padding:8px;">${escapeText(line.title)}<br>Qty: ${line.quantity}${badge}${unavailable}</td>${price}</tr>`;
            }).join('');
            const moreLine = more > 0 ? `<p style="margin:8px 0;font-size:13px;color:${safeColor(kit.colors.mutedText, '#6b7280')};">…and ${more} more items in the cart</p>` : '';
            const total = block.showPrices && input?.commerce?.cartTotal ? `<p style="margin:8px 0;font-weight:700;">Cart total: ${escapeText(input.commerce.cartTotal)}</p>` : (block.showPrices ? `<p style="margin:8px 0;font-weight:700;">Cart total: 312.00 PLN</p>` : '');
            const href = safeHref(block.ctaUrl);
            const cta = block.showCta && href ? `<p style="margin:12px 0 0;text-align:center;"><a href="${escapeText(href)}" style="display:inline-block;background:${safeColor(kit.colors.primary, '#111827')};color:#ffffff;text-decoration:none;border-radius:${kit.buttonStyle.borderRadiusPx}px;padding:${buttonPadding(kit)};">${escapePreservingPlaceholders(block.ctaLabel)}</a></p>` : '';
            return wrap(`<p style="margin:0 0 8px;font-weight:700;">Your cart is waiting</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table>${moreLine}${total}${cta}`);
        }
        case 'erp_quote_summary': {
            const quote = input?.erp?.simulator === 'fallback' ? null : (input?.erp?.quote ?? SAMPLE_ERP_QUOTE);
            if (!quote)
                return block.fallbackMode === 'fallback' && block.fallbackText ? wrap(`<p>${escapeText(block.fallbackText)}</p>`) : '';
            const lines = block.showLines ? quote.lines.slice(0, block.maxLines).map((line) => `<tr><td>${escapeText(line.title)}</td><td>${line.quantity}</td><td>${escapeText(line.amount)}</td></tr>`).join('') : '';
            const totals = block.showTotals ? `<p>Net ${escapeText(quote.netTotal)} ${escapeText(quote.currencyCode)}</p>` : '';
            const cta = block.showAcceptCta && quote.acceptUrl ? `<p><a href="${escapeText(quote.acceptUrl)}">Accept quote</a></p>` : '';
            return wrap(`<p><strong>${escapeText(quote.quoteNumber)}</strong>${quote.validUntil ? ` · ${escapeText(quote.validUntil)}` : ''}</p>${lines ? `<table>${lines}</table>` : ''}${totals}${cta}`);
        }
        case 'erp_invoice_status': {
            const invoice = input?.erp?.simulator === 'fallback' ? null : (input?.erp?.invoice ?? SAMPLE_ERP_INVOICE);
            if (!invoice)
                return block.fallbackMode === 'fallback' && block.fallbackText ? wrap(`<p>${escapeText(block.fallbackText)}</p>`) : '';
            return wrap(`<p><strong>${escapeText(invoice.invoiceNumber)}</strong></p><p>${escapeText(invoice.outstanding)} ${escapeText(invoice.currencyCode)}</p><p>${invoice.overdue ? 'Overdue' : 'Due'} ${escapeText(invoice.dueDate ?? '')}</p>`);
        }
        case 'erp_shipment_tracking': {
            const shipment = input?.erp?.simulator === 'fallback' ? null : (input?.erp?.shipment ?? SAMPLE_ERP_SHIPMENT);
            if (!shipment)
                return block.fallbackMode === 'fallback' && block.fallbackText ? wrap(`<p>${escapeText(block.fallbackText)}</p>`) : '';
            return wrap(`<p>${escapeText(shipment.carrier)} · ${escapeText(shipment.status)}</p><p>${escapeText(shipment.trackingNumber ?? '')}</p>`);
        }
        case 'erp_recurring_order': {
            const recurring = input?.erp?.simulator === 'fallback' ? null : (input?.erp?.recurring ?? SAMPLE_ERP_RECURRING);
            if (!recurring)
                return block.fallbackMode === 'fallback' && block.fallbackText ? wrap(`<p>${escapeText(block.fallbackText)}</p>`) : '';
            return wrap(`<p>${escapeText(recurring.nextInvoiceOn)} · ${escapeText(recurring.frequency)}</p><p>${escapeText(recurring.amount)} ${escapeText(recurring.currencyCode)}</p>`);
        }
        case 'erp_catalog_live_sku': {
            const catalog = input?.erp?.simulator === 'fallback' ? null : (input?.erp?.catalog ?? SAMPLE_ERP_CATALOG);
            if (!catalog)
                return block.fallbackMode === 'fallback' && block.fallbackText ? wrap(`<p>${escapeText(block.fallbackText)}</p>`) : '';
            return wrap(`<p><strong>${escapeText(catalog.title)}</strong></p><p>${escapeText(catalog.price)}</p><p>${escapeText(catalog.availability)}</p>`);
        }
        case 'divider':
            return wrap(`<hr style="border:0;border-top:1px solid ${safeColor(kit.colors.secondary, '#e5e7eb')};margin:0;">`);
        case 'social': {
            const links = block.useBrandKitLinks ? kit.footer.socialLinks : (block.links ?? []);
            if (links.length === 0) {
                warnings.push(`social ${block.id}: no links to render`);
                return '';
            }
            const items = links.flatMap((link) => {
                const href = safeHref(link.url);
                if (!href) {
                    warnings.push(`social ${block.id}: ${link.network} URL dropped`);
                    return [];
                }
                return [`<a href="${escapeText(href)}" style="color:${safeColor(kit.colors.primary, '#111827')};margin-right:12px;">${escapeText(link.network)}</a>`];
            });
            return wrap(items.join(''));
        }
        case 'footer': {
            const company = escapePreservingPlaceholders(block.companyLine || kit.footer.companyLine);
            const address = block.addressLine
                ? `<br>${escapePreservingPlaceholders(block.addressLine)}`
                : (kit.footer.addressLine ? `<br>${escapePreservingPlaceholders(kit.footer.addressLine)}` : '');
            const unsub = `<a href="{{unsubscribeUrl}}" style="color:${safeColor(kit.colors.mutedText, '#6b7280')};">${escapePreservingPlaceholders(block.unsubscribeLabel)}</a>`;
            const prefs = block.includePreferencesLink
                ? ` · <a href="{{preferencesUrl}}" style="color:${safeColor(kit.colors.mutedText, '#6b7280')};">${escapePreservingPlaceholders(block.preferencesLabel || 'Preferences')}</a>`
                : '';
            return wrap(`<p style="margin:0;font-size:12px;color:${safeColor(kit.colors.mutedText, '#6b7280')};">${company}${address}</p><p style="margin:8px 0 0;font-size:12px;">${unsub}${prefs}</p>`);
        }
        default:
            return '';
    }
}
function renderSection(section: EmailSection, kit: BrandKit, warnings: string[], input?: CompileInput): string {
    const bg = safeColor(section.backgroundColor, kit.colors.surface);
    const pad = padOf(section.paddingY, 16);
    const cells = section.columns.map((column) => {
        const blocks = column.blocks.map((block) => renderBlock(block, kit, warnings, input)).join('');
        return `<td valign="top" width="${Math.round(column.widthPct)}%" style="width:${column.widthPct}%;vertical-align:top;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${blocks}</table></td>`;
    }).join('');
    return `<tr><td style="background:${bg};padding:${pad}px 24px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>${cells}</tr></table></td></tr>`;
}
function complianceFooter(kit: BrandKit): string {
    const line = kit.footer.companyLine
        ? `<p style="margin:0 0 8px;font-size:12px;color:${safeColor(kit.colors.mutedText, '#6b7280')};">${escapePreservingPlaceholders(kit.footer.companyLine)}</p>`
        : '';
    return `<tr><td style="padding:16px 24px;text-align:center;">${line}<p style="margin:0;font-size:12px;"><a href="{{unsubscribeUrl}}" style="color:${safeColor(kit.colors.mutedText, '#6b7280')};">{{unsubscribeUrl}}</a></p></td></tr>`;
}
function documentHasUnsubscribe(html: string): boolean {
    return html.includes('{{unsubscribeUrl}}');
}
export function compileEmailDocument(input: CompileInput): CompileResult {
    const warnings: string[] = [];
    const kit = applyBrandOverride(input.brandKit ?? DEFAULT_BRAND_KIT, input.document.brandKitOverride);
    const width = 600;
    const pageBg = safeColor(input.document.brandKitOverride?.backgroundColor, kit.colors.background);
    const preheader = input.preheader
        ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;">${escapePreservingPlaceholders(input.preheader)}</div>`
        : '';
    let inner = '';
    if (input.document.editorMode === 'html' && input.bodyHtml) {
        // Author HTML, the same trust as a step's bodyHtml: campaigns.manage already gates who can write it.
        inner = input.bodyHtml;
    }
    else {
        const sections = input.sections ?? input.document.sections;
        if (sections.length === 0)
            warnings.push('document has no sections');
        const rows = sections.map((section) => renderSection(section, kit, warnings, input)).join('');
        inner = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${pageBg};"><tr><td align="center"><table role="presentation" width="${width}" cellpadding="0" cellspacing="0" style="width:100%;max-width:${width}px;background:${safeColor(kit.colors.surface, '#ffffff')};">${rows}</table></td></tr></table>`;
    }
    if (!documentHasUnsubscribe(inner)) {
        warnings.push('unsubscribe link was appended because the document did not include one');
        inner += `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${complianceFooter(kit)}</table>`;
    }
    let html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;padding:0;background:${pageBg};">${preheader}${inner}</body></html>`;
    if (input.utm)
        html = applyAutoUtm(html, input.utm);
    return { html, warnings };
}
function applyBrandOverride(kit: BrandKit, override: EmailDocumentV1['brandKitOverride']): BrandKit {
    if (!override)
        return kit;
    return {
        ...kit,
        colors: {
            ...kit.colors,
            ...(override.backgroundColor ? { background: override.backgroundColor } : {}),
            ...(override.surfaceColor ? { surface: override.surfaceColor } : {}),
            ...(override.primaryColor ? { primary: override.primaryColor } : {}),
        },
        typography: {
            ...kit.typography,
            ...(override.fontFamily && override.fontFamily in FONT_STACK
                ? { headingFont: override.fontFamily as BrandKit['typography']['headingFont'], bodyFont: override.fontFamily as BrandKit['typography']['bodyFont'] }
                : {}),
        },
    };
}
export function resolveAutoUtm(config: {
    autoUtm?: {
        enabled?: boolean;
        source?: string;
        medium?: string;
        campaign?: string;
    } | null;
} | null | undefined, slug: string): UtmParams | null {
    const utm = config?.autoUtm;
    if (utm && utm.enabled === false)
        return null;
    return {
        source: utm?.source?.trim() || 'open_mercato',
        medium: utm?.medium?.trim() || 'email',
        campaign: utm?.campaign?.trim() || slug,
    };
}
export function broadcastSlug(name: string): string {
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    return slug || 'broadcast';
}
/**
 * exact customer locale, then its language, then the document default, then the brand kit default.
 *
 * Per field, so a Polish subject line does not throw away an English body the author already wrote.
 */
export function resolveDocumentLocale(input: {
    document: EmailDocumentV1;
    customerLocale?: string | null;
    brandDefaultLocale?: string | null;
}): {
    locale: EmailLocale;
    sections: EmailSection[];
    bodyHtml?: string;
    subject?: string;
    preheader?: string;
} {
    const { document } = input;
    const chain: string[] = [];
    const push = (value: string | null | undefined) => {
        if (!value)
            return;
        const trimmed = value.trim();
        if (!trimmed || chain.includes(trimmed))
            return;
        chain.push(trimmed);
        const base = trimmed.split('-')[0]?.toLowerCase();
        if (base && !chain.includes(base))
            chain.push(base);
    };
    push(input.customerLocale);
    push(document.defaultLocale);
    push(input.brandDefaultLocale);
    const overrides = document.localeOverrides ?? {};
    const pick = <K extends 'subject' | 'preheader' | 'bodyHtml' | 'sections'>(key: K) => {
        for (const locale of chain) {
            const copy = overrides[locale as EmailLocale];
            const value = copy?.[key];
            if (value !== undefined && value !== '')
                return value;
        }
        return undefined;
    };
    const sections = (pick('sections') as EmailSection[] | undefined) ?? document.sections;
    const bodyHtml = pick('bodyHtml') as string | undefined;
    return {
        locale: document.defaultLocale,
        sections,
        ...(bodyHtml ? { bodyHtml } : {}),
        ...(typeof pick('subject') === 'string' ? { subject: pick('subject') as string } : {}),
        ...(typeof pick('preheader') === 'string' ? { preheader: pick('preheader') as string } : {}),
    };
}
