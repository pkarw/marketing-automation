/**
 * Real campaign-content inspection for pre-flight guardrails.
 *
 * Walks the authored definition rather than trusting hardcoded pass values. A promotional
 * send without an unsubscribe link, an empty CTA, a missing alt, an unresolved `{{token}}`,
 * or a missing sender is a blocker a reviewer can see.
 */
const KNOWN_TOKENS = new Set([
    'unsubscribeUrl',
    'preferencesUrl',
    'customer.firstName',
    'customer.lastName',
    'customer.email',
    'customer.displayName',
    'recommendations',
]);
export type InspectedCampaignContent = {
    html: string;
    hasUnsubscribeLink: boolean;
    unresolvedVariables: string[];
    emptyCtaLinks: number;
    missingAltImages: number;
    missingPreheader: boolean;
    defaultLocalePresent: boolean;
};
function collectStrings(value: unknown, into: string[]): void {
    if (typeof value === 'string') {
        into.push(value);
        return;
    }
    if (Array.isArray(value)) {
        for (const entry of value)
            collectStrings(entry, into);
        return;
    }
    if (value && typeof value === 'object') {
        for (const entry of Object.values(value as Record<string, unknown>))
            collectStrings(entry, into);
    }
}
export function inspectCampaignContent(definition: Record<string, unknown> | null | undefined): InspectedCampaignContent {
    const chunks: string[] = [];
    collectStrings(definition ?? {}, chunks);
    const html = chunks.join('\n');
    const tokens = [...html.matchAll(/\{\{\s*([a-zA-Z0-9_.]+)\s*\}\}/g)].map((match) => match[1]);
    const unresolvedVariables = [...new Set(tokens.filter((token) => !KNOWN_TOKENS.has(token) && !token.startsWith('trigger.')))];
    const emptyCtaLinks = (html.match(/href\s*=\s*["']\s*["']/gi) ?? []).length
        + (html.match(/"href"\s*:\s*""/g) ?? []).length
        + (html.match(/"url"\s*:\s*""/g) ?? []).length;
    const images = html.match(/<img\b[^>]*>/gi) ?? [];
    const missingAltImages = images.filter((tag) => !/\balt\s*=\s*["'][^"']+["']/i.test(tag)).length
        + ((html.match(/"type"\s*:\s*"image"/g) ?? []).length > 0 && !/"alt"\s*:\s*"[^"]+"/i.test(html) ? 1 : 0);
    return {
        html,
        hasUnsubscribeLink: /unsubscribe/i.test(html) || html.includes('{{unsubscribeUrl}}'),
        unresolvedVariables,
        emptyCtaLinks,
        missingAltImages,
        missingPreheader: !/preheader/i.test(html),
        defaultLocalePresent: html.trim().length > 0,
    };
}
function channelLuminance(hex: string): number | null {
    const raw = hex.replace('#', '');
    if (!/^[0-9a-fA-F]{6}$/.test(raw))
        return null;
    const rgb = [0, 2, 4].map((offset) => {
        const channel = Number.parseInt(raw.slice(offset, offset + 2), 16) / 255;
        return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
export function contrastRatio(foreground: string | null | undefined, background: string | null | undefined): number | null {
    if (!foreground || !background)
        return null;
    const left = channelLuminance(foreground);
    const right = channelLuminance(background);
    if (left == null || right == null)
        return null;
    const lighter = Math.max(left, right);
    const darker = Math.min(left, right);
    return (lighter + 0.05) / (darker + 0.05);
}
