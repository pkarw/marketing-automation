import type { EmailBlock, EmailBlockType, EmailDocumentV1, EmailLocale, EmailSection, ColumnLayoutPreset } from "./schema.js";
import { EMAIL_LOCALES } from "./schema.js";
const WIDTHS: Record<ColumnLayoutPreset, number[]> = {
    '100': [100],
    '50-50': [50, 50],
    '33-67': [33, 67],
    '67-33': [67, 33],
    '33-33-33': [33, 33, 34],
};
export function newEmailId(prefix: string): string {
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}
export function emptyBlock(type: EmailBlockType, id = newEmailId('block')): EmailBlock {
    switch (type) {
        case 'heading': return { id, type, level: 'h1', text: '' };
        case 'text': return { id, type, text: '' };
        case 'image': return { id, type, src: '', alt: '' };
        case 'button': return { id, type, label: '', href: '' };
        case 'product_card': return {
            id, type, title: '', priceText: '', ctaLabel: '', ctaUrl: '', productId: null,
            stockGuardrail: { enabled: true, onOutOfStock: 'hide', substituteRule: 'relations', lowStockBadge: { enabled: true, threshold: 5, label: 'Last items in stock', tone: 'warning' } },
        };
        case 'coupon_code': return {
            id, type, source: 'journey_step', stepId: null, staticCode: null, frame: 'dashed',
            heading: 'Your personal discount code', showExpiry: true, showCta: true,
            ctaLabel: 'Use code in cart', ctaUrl: '/cart', autoApply: true,
        };
        case 'cart_summary': return {
            id, type, layout: 'list', maxItems: 3, showThumbnails: true, showPrices: true, showCta: true,
            ctaLabel: 'Return to cart', ctaUrl: '/cart',
            stockGuardrail: { enabled: true, onOutOfStock: 'hide', lowStockBadge: true, lowStockThreshold: 5 },
        };
        case 'erp_quote_summary': return { id, type, source: 'latest_open', showLines: true, maxLines: 5, showTotals: true, showAcceptCta: true, fallbackMode: 'hide' };
        case 'erp_invoice_status': return { id, type, fallbackMode: 'hide' };
        case 'erp_shipment_tracking': return { id, type, fallbackMode: 'hide' };
        case 'erp_recurring_order': return { id, type, fallbackMode: 'hide' };
        case 'erp_catalog_live_sku': return { id, type, productId: null, fallbackMode: 'hide' };
        case 'divider': return { id, type };
        case 'social': return { id, type, useBrandKitLinks: true };
        case 'footer': return { id, type, companyLine: '', unsubscribeLabel: '{{unsubscribeUrl}}', includePreferencesLink: true };
        default: return { id, type: 'text', text: '' };
    }
}
export function emptySection(layout: ColumnLayoutPreset = '100', id = newEmailId('section')): EmailSection {
    return {
        id,
        layout,
        columns: WIDTHS[layout].map((widthPct) => ({ id: newEmailId('col'), widthPct, blocks: [] })),
    };
}
/** An existing HTML email opens in code mode. Nothing is parsed into blocks. */
export function documentFromHtml(bodyHtml: string, subject = '', preheader = ''): EmailDocumentV1 {
    const locale: EmailLocale = 'en';
    return {
        version: 1,
        editorMode: 'html',
        defaultLocale: locale,
        sections: [],
        localeOverrides: {
            [locale]: {
                ...(subject ? { subject } : {}),
                ...(preheader ? { preheader } : {}),
                ...(bodyHtml ? { bodyHtml } : {}),
            },
        },
    };
}
export function emptyBlocksDocument(): EmailDocumentV1 {
    return {
        version: 1,
        editorMode: 'blocks',
        defaultLocale: 'en',
        sections: [emptySection('100')],
        localeOverrides: { en: { subject: '', preheader: '' } },
    };
}
export function activeCopy(document: EmailDocumentV1, locale: EmailLocale) {
    const override = document.localeOverrides?.[locale];
    const inherited = locale !== document.defaultLocale && !override;
    const sections = override?.sections ?? document.sections;
    const bodyHtml = override?.bodyHtml ?? document.localeOverrides?.[document.defaultLocale]?.bodyHtml ?? '';
    const subject = override?.subject ?? document.localeOverrides?.[document.defaultLocale]?.subject ?? '';
    const preheader = override?.preheader ?? document.localeOverrides?.[document.defaultLocale]?.preheader ?? '';
    return { inherited, sections, bodyHtml, subject, preheader };
}
function sectionsIncludeFooter(sections: EmailDocumentV1['sections'] | undefined): boolean {
    return (sections ?? []).some((section) => section.columns.some((column) => column.blocks.some((block) => block.type === 'footer')));
}
/**
 * A footer block is enough.
 *
 * The compiler always writes `href="{{unsubscribeUrl}}"` for a footer, even when the visible label
 * is plain text such as "Unsubscribe". Looking only for the token missed every starter footer.
 */
export function documentHasUnsubscribe(document: EmailDocumentV1): boolean {
    if (JSON.stringify(document).includes('{{unsubscribeUrl}}'))
        return true;
    if (sectionsIncludeFooter(document.sections))
        return true;
    return Object.values(document.localeOverrides ?? {}).some((override) => sectionsIncludeFooter(override?.sections));
}
export function withFooter(document: EmailDocumentV1): EmailDocumentV1 {
    if (documentHasUnsubscribe(document))
        return document;
    const footer = emptyBlock('footer');
    const sections = document.sections.length > 0 ? document.sections : [emptySection('100')];
    const last = sections[sections.length - 1];
    const columns = last.columns.map((column, index) => (index === 0 ? { ...column, blocks: [...column.blocks, footer] } : column));
    return { ...document, sections: [...sections.slice(0, -1), { ...last, columns }] };
}
export function setEditorMode(document: EmailDocumentV1, editorMode: 'blocks' | 'html'): EmailDocumentV1 {
    if (editorMode === document.editorMode)
        return document;
    if (editorMode === 'blocks' && document.sections.length === 0) {
        return { ...document, editorMode, sections: [emptySection('100')] };
    }
    return { ...document, editorMode };
}
export function copyLocaleFromDefault(document: EmailDocumentV1, locale: EmailLocale): EmailDocumentV1 {
    const source = activeCopy(document, document.defaultLocale);
    return {
        ...document,
        localeOverrides: {
            ...(document.localeOverrides ?? {}),
            [locale]: {
                subject: source.subject,
                preheader: source.preheader,
                sections: structuredClone(source.sections),
                ...(source.bodyHtml ? { bodyHtml: source.bodyHtml } : {}),
            },
        },
    };
}
export function resetLocale(document: EmailDocumentV1, locale: EmailLocale): EmailDocumentV1 {
    if (locale === document.defaultLocale)
        return document;
    const overrides = { ...(document.localeOverrides ?? {}) };
    delete overrides[locale];
    return { ...document, localeOverrides: overrides };
}
export function writeLocaleField(document: EmailDocumentV1, locale: EmailLocale, patch: {
    subject?: string;
    preheader?: string;
    bodyHtml?: string;
    sections?: EmailSection[];
}): EmailDocumentV1 {
    const copy = { ...(document.localeOverrides?.[locale] ?? {}) };
    if (patch.subject !== undefined)
        copy.subject = patch.subject;
    if (patch.preheader !== undefined)
        copy.preheader = patch.preheader;
    if (patch.bodyHtml !== undefined)
        copy.bodyHtml = patch.bodyHtml;
    if (patch.sections !== undefined) {
        if (locale === document.defaultLocale) {
            return {
                ...document,
                sections: patch.sections,
                localeOverrides: { ...(document.localeOverrides ?? {}), [locale]: copy },
            };
        }
        copy.sections = patch.sections;
    }
    return {
        ...document,
        localeOverrides: { ...(document.localeOverrides ?? {}), [locale]: copy },
    };
}
export function updateBlock(sections: EmailSection[], blockId: string, patch: Record<string, unknown>): EmailSection[] {
    return sections.map((section) => ({
        ...section,
        columns: section.columns.map((column) => ({
            ...column,
            blocks: column.blocks.map((block) => (block.id === blockId ? { ...block, ...patch } as EmailBlock : block)),
        })),
    }));
}
export function insertBlock(sections: EmailSection[], sectionId: string, columnIndex: number, block: EmailBlock, index: number | null): EmailSection[] {
    return sections.map((section) => {
        if (section.id !== sectionId)
            return section;
        return {
            ...section,
            columns: section.columns.map((column, position) => {
                if (position !== columnIndex)
                    return column;
                const blocks = column.blocks.slice();
                blocks.splice(index ?? blocks.length, 0, block);
                return { ...column, blocks };
            }),
        };
    });
}
export function moveBlock(sections: EmailSection[], blockId: string, direction: -1 | 1): EmailSection[] {
    return sections.map((section) => ({
        ...section,
        columns: section.columns.map((column) => {
            const index = column.blocks.findIndex((block) => block.id === blockId);
            const target = index + direction;
            if (index < 0 || target < 0 || target >= column.blocks.length)
                return column;
            const blocks = column.blocks.slice();
            const [moved] = blocks.splice(index, 1);
            blocks.splice(target, 0, moved);
            return { ...column, blocks };
        }),
    }));
}
export function duplicateBlock(sections: EmailSection[], blockId: string): EmailSection[] {
    return sections.map((section) => ({
        ...section,
        columns: section.columns.map((column) => {
            const index = column.blocks.findIndex((block) => block.id === blockId);
            if (index < 0)
                return column;
            const blocks = column.blocks.slice();
            blocks.splice(index + 1, 0, { ...column.blocks[index], id: newEmailId('block') });
            return { ...column, blocks };
        }),
    }));
}
export function removeBlock(sections: EmailSection[], blockId: string): EmailSection[] {
    return sections.map((section) => ({
        ...section,
        columns: section.columns.map((column) => ({
            ...column,
            blocks: column.blocks.filter((block) => block.id !== blockId),
        })),
    }));
}
export function setSectionLayout(sections: EmailSection[], sectionId: string, layout: ColumnLayoutPreset): EmailSection[] {
    return sections.map((section) => {
        if (section.id !== sectionId)
            return section;
        const widths = WIDTHS[layout];
        const columns = widths.map((widthPct, index) => section.columns[index] ?? { id: newEmailId('col'), widthPct, blocks: [] });
        return { ...section, layout, columns: columns.map((column, index) => ({ ...column, widthPct: widths[index] })) };
    });
}
export const STUDIO_LOCALES = EMAIL_LOCALES;
