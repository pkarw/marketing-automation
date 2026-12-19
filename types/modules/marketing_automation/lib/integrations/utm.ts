export type UtmTemplate = {
    source: string;
    medium: string;
    campaign: string;
    content?: string;
    term?: string;
};
export type UtmContext = {
    channel: 'email' | 'sms' | 'portal';
    campaignName: string;
    variant?: string | null;
    segmentName?: string | null;
};
const SKIP_PREFIXES = ['mailto:', 'tel:', '#'];
const SKIP_MARKERS = ['{{unsubscribeUrl}}', '{{preferencesUrl}}', '/unsubscribe', '/doi', 'one-click'];
export function campaignSlug(name: string): string {
    const slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    return slug || 'campaign';
}
export function resolveUtmValue(token: string, ctx: UtmContext): string {
    const trimmed = token.trim();
    if (trimmed === '[channel]' || trimmed === 'channel')
        return ctx.channel;
    if (trimmed === '[campaign]' || trimmed === 'campaign')
        return campaignSlug(ctx.campaignName);
    if (trimmed === '[variant]' || trimmed === 'variant')
        return ctx.variant?.trim() || '';
    if (trimmed === '[segment]' || trimmed === 'segment')
        return ctx.segmentName?.trim() || '';
    return trimmed;
}
export function shouldSkipUtm(href: string): boolean {
    const value = href.trim();
    if (!value)
        return true;
    const lower = value.toLowerCase();
    if (SKIP_PREFIXES.some((prefix) => lower.startsWith(prefix)))
        return true;
    if (SKIP_MARKERS.some((marker) => value.includes(marker)))
        return true;
    if (!/^https?:\/\//i.test(value) && !value.startsWith('/'))
        return true;
    return false;
}
export function buildTaggedUrl(href: string, template: UtmTemplate, ctx: UtmContext, preserveManual = true): string {
    if (shouldSkipUtm(href))
        return href;
    let url: URL;
    try {
        url = new URL(href, 'https://preview.local');
    }
    catch {
        return href;
    }
    const pairs: Array<[
        string,
        string
    ]> = [
        ['utm_source', resolveUtmValue(template.source, ctx)],
        ['utm_medium', resolveUtmValue(template.medium, ctx)],
        ['utm_campaign', resolveUtmValue(template.campaign, ctx)],
        ['utm_content', resolveUtmValue(template.content ?? '', ctx)],
        ['utm_term', resolveUtmValue(template.term ?? '', ctx)],
    ];
    for (const [key, value] of pairs) {
        if (!value)
            continue;
        if (preserveManual && url.searchParams.has(key))
            continue;
        url.searchParams.set(key, value);
    }
    if (href.startsWith('http://') || href.startsWith('https://'))
        return url.toString();
    return `${url.pathname}${url.search}${url.hash}`;
}
export function previewTaggedUrl(sampleUrl: string, template: UtmTemplate, ctx: UtmContext, preserveManual = true): string {
    return buildTaggedUrl(sampleUrl, template, ctx, preserveManual);
}
export const DEFAULT_UTM_TEMPLATE: UtmTemplate = {
    source: 'open_mercato',
    medium: '[channel]',
    campaign: '[campaign]',
    content: '[variant]',
    term: '',
};
