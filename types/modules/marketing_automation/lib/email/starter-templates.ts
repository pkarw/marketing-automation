import type { EmailDocumentV1, EmailSection } from "./schema.js";
/**
 * Six starter documents.
 *
 * They are code, not rows: every tenant can start from the same six, and a custom template is a
 * saved copy. Keys are stable because a broadcast and the template gallery both name them.
 */
export const STARTER_TEMPLATE_KEYS = [
    'welcome',
    'product_promo',
    'post_purchase_nps',
    'win_back',
    'minimal_letter',
    'newsletter_digest',
] as const;
export type StarterTemplateKey = (typeof STARTER_TEMPLATE_KEYS)[number];
function section(id: string, blocks: EmailSection['columns'][number]['blocks']): EmailSection {
    return {
        id,
        layout: '100',
        columns: [{ id: `${id}-col`, widthPct: 100, blocks }],
    };
}
function doc(sections: EmailSection[]): EmailDocumentV1 {
    return { version: 1, editorMode: 'blocks', defaultLocale: 'en', sections };
}
const footer = {
    id: 'footer',
    type: 'footer' as const,
    companyLine: '{{brand.companyLine}}',
    unsubscribeLabel: 'Unsubscribe',
    preferencesLabel: 'Email preferences',
    includePreferencesLink: true,
};
export function starterTemplate(key: StarterTemplateKey): EmailDocumentV1 {
    switch (key) {
        case 'welcome':
            return doc([
                section('hero', [
                    { id: 'h', type: 'heading', level: 'h1', text: 'Welcome, {{customer.displayName | default: "there"}}' },
                    { id: 't', type: 'text', text: 'Thanks for joining. Here is what to expect from us.' },
                    { id: 'b', type: 'button', label: 'Visit the shop', href: '{{shopUrl}}' },
                    footer,
                ]),
            ]);
        case 'product_promo':
            return doc([
                section('promo', [
                    { id: 'h', type: 'heading', level: 'h1', text: 'A product worth a look' },
                    {
                        id: 'p',
                        type: 'product_card',
                        productId: null,
                        title: '{{product.title}}',
                        priceText: '{{product.price}}',
                        imageUrl: '{{product.imageUrl}}',
                        ctaLabel: 'Shop now',
                        ctaUrl: '{{product.url}}',
                        showPrice: true,
                    },
                    footer,
                ]),
            ]);
        case 'post_purchase_nps':
            return doc([
                section('nps', [
                    { id: 'h', type: 'heading', level: 'h2', text: 'How did we do?' },
                    { id: 't', type: 'text', text: 'Your order is on its way. One question, ten seconds.' },
                    { id: 'b', type: 'button', label: 'Rate your experience', href: '{{surveyUrl}}' },
                    footer,
                ]),
            ]);
        case 'win_back':
            return doc([
                section('winback', [
                    { id: 'h', type: 'heading', level: 'h1', text: 'We have not seen you in a while' },
                    { id: 't', type: 'text', text: 'It has been a bit. Here is what is new since your last order.' },
                    { id: 'b', type: 'button', label: 'Come back', href: '{{shopUrl}}' },
                    footer,
                ]),
            ]);
        case 'minimal_letter':
            return doc([
                section('letter', [
                    { id: 't', type: 'text', text: 'Hello {{customer.displayName | default: "there"}},' + '\n\nA short note, nothing else.' },
                    footer,
                ]),
            ]);
        case 'newsletter_digest':
            return doc([
                section('digest', [
                    { id: 'h', type: 'heading', level: 'h1', text: 'This week' },
                    { id: 't', type: 'text', text: 'A few things we thought you would want, and nothing you did not.' },
                    { id: 's', type: 'social', useBrandKitLinks: true },
                    footer,
                ]),
            ]);
        default:
            return doc([]);
    }
}
export function listStarterTemplates(): Array<{
    key: StarterTemplateKey;
    document: EmailDocumentV1;
}> {
    return STARTER_TEMPLATE_KEYS.map((key) => ({ key, document: starterTemplate(key) }));
}
