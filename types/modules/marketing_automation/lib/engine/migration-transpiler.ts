/**
 * Variable transpiler for Migration Studio.
 *
 * Source platforms ship Liquid, Mailchimp merge tags and HubSpot tokens. Open Mercato
 * templates use `{{ customer.* }}` and `{{ unsubscribe_url }}`. This module is pure so
 * the dry-run preview and the import worker share one conversion.
 */
export type MigrationProvider = 'klaviyo' | 'mailchimp' | 'brevo' | 'hubspot';
export type TranspileWarning = {
    source: string;
    reason: 'unsupported_loop' | 'unknown_token';
};
export type TranspileResult = {
    html: string;
    converted: number;
    warnings: TranspileWarning[];
    pills: Array<{
        source: string;
        labelKey: string;
        fallback: string;
    }>;
};
const PILLS: Record<string, {
    labelKey: string;
    fallback: string;
}> = {
    'customer.email': { labelKey: 'marketing_automation.migrations.pill.email', fallback: 'Customer email' },
    'customer.firstName': { labelKey: 'marketing_automation.migrations.pill.firstName', fallback: 'Customer first name' },
    'customer.lastName': { labelKey: 'marketing_automation.migrations.pill.lastName', fallback: 'Customer last name' },
    unsubscribe_url: { labelKey: 'marketing_automation.migrations.pill.unsubscribe', fallback: 'Unsubscribe link' },
};
function pillFor(target: string, source: string): TranspileResult['pills'][number] {
    const key = target.replace(/\s*\|\s*default:.*$/, '').trim();
    const known = PILLS[key] ?? { labelKey: 'marketing_automation.migrations.pill.custom', fallback: 'Converted field' };
    return { source, ...known };
}
function replaceAll(html: string, pattern: RegExp, target: string, pills: TranspileResult['pills']): {
    html: string;
    count: number;
} {
    let count = 0;
    const next = html.replace(pattern, (match) => {
        count += 1;
        pills.push(pillFor(target, match));
        return `{{ ${target} }}`;
    });
    return { html: next, count };
}
export function transpileTemplate(provider: MigrationProvider, html: string): TranspileResult {
    const pills: TranspileResult['pills'] = [];
    const warnings: TranspileWarning[] = [];
    let next = html;
    let converted = 0;
    const apply = (pattern: RegExp, target: string) => {
        const result = replaceAll(next, pattern, target, pills);
        next = result.html;
        converted += result.count;
    };
    if (provider === 'klaviyo') {
        apply(/\{\{\s*person\.email\s*\}\}/gi, 'customer.email');
        apply(/\{\{\s*email\s*\}\}/gi, 'customer.email');
        apply(/\{\{\s*first_name\s*\|\s*default:\s*'([^']*)'\s*\}\}/gi, "customer.firstName | default: '$1'");
        apply(/\{\{\s*first_name\s*\}\}/gi, 'customer.firstName');
        apply(/\{\{\s*last_name\s*\}\}/gi, 'customer.lastName');
        apply(/\{%\s*unsubscribe\s*%\}/gi, 'unsubscribe_url');
    }
    else if (provider === 'mailchimp') {
        apply(/\*\|EMAIL\|\*/gi, 'customer.email');
        apply(/\*\|FNAME\|\*/gi, 'customer.firstName');
        apply(/\*\|LNAME\|\*/gi, 'customer.lastName');
        apply(/\*\|UNSUB\|\*/gi, 'unsubscribe_url');
    }
    else {
        apply(/\{\{\s*contact\.EMAIL\s*\}\}/gi, 'customer.email');
        apply(/\{\{\s*contact\.email\s*\}\}/gi, 'customer.email');
        apply(/\{\{\s*contact\.firstname\s*\}\}/gi, 'customer.firstName');
        apply(/\{\{\s*contact\.FIRSTNAME\s*\}\}/gi, 'customer.firstName');
        apply(/\{\{\s*contact\.lastname\s*\}\}/gi, 'customer.lastName');
        apply(/\{\{\s*unsubscribe_link\s*\}\}/gi, 'unsubscribe_url');
    }
    const loops = next.match(/\{%\s*for\b[\s\S]*?%\}/gi) ?? [];
    for (const loop of loops)
        warnings.push({ source: loop, reason: 'unsupported_loop' });
    const leftover = next.match(/\{\{[^}]+\}\}|\*\|[A-Z0-9_]+\|\*|\{%[^%]+%\}/g) ?? [];
    for (const token of leftover) {
        if (token.includes('customer.') || token.includes('unsubscribe_url'))
            continue;
        warnings.push({ source: token, reason: 'unknown_token' });
    }
    return { html: next, converted, warnings, pills };
}
export function sanitizeImportedHtml(html: string): string {
    return html
        .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
        .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '')
        .replace(/javascript:/gi, '');
}
export const MIGRATION_PHASES = ['suppression', 'contact', 'list', 'template'] as const;
export type MigrationPhase = (typeof MIGRATION_PHASES)[number];
export function assertSuppressionFirst(phases: string[]): boolean {
    return phases[0] === 'suppression';
}
export const ZIP_BOMB_MAX_RATIO = 20;
export const ZIP_BOMB_MAX_UNCOMPRESSED_BYTES = 250 * 1024 * 1024;
export const ZIP_BOMB_MAX_FILES = 500;
export const MIGRATION_CHUNK_SIZE = 250;
export const MIGRATION_ARCHIVE_TTL_HOURS = 24;
export const MIGRATION_ITEM_TTL_DAYS = 30;
export const SHADOW_RUN_TTL_DAYS = 14;
export const CIRCUIT_BREAKER_TTL_DAYS = 180;
export const MIGRATION_RUN_TTL_DAYS = 90;
export function detectZipBomb(input: {
    compressedBytes: number;
    uncompressedBytes: number;
    fileCount: number;
}): string | null {
    if (input.fileCount > ZIP_BOMB_MAX_FILES)
        return 'too_many_files';
    if (input.uncompressedBytes > ZIP_BOMB_MAX_UNCOMPRESSED_BYTES)
        return 'uncompressed_too_large';
    if (input.compressedBytes > 0 && input.uncompressedBytes / input.compressedBytes > ZIP_BOMB_MAX_RATIO)
        return 'ratio_exceeded';
    return null;
}
export type ParsedContact = {
    email: string;
    phone?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    consentState?: 'subscribed' | 'unsubscribed' | 'unrecorded';
    consentChannel?: string | null;
    consentSource?: string | null;
    consentAt?: string | null;
    legalBasis?: string | null;
};
export type ParsedSuppression = {
    email: string;
    reason: 'unsubscribe' | 'hard_bounce' | 'spam_complaint';
    occurredAt?: string | null;
};
export function neverOverwriteUnsubscribed(current: string | null | undefined, incoming: string | null | undefined): string {
    if (current === 'unsubscribed')
        return 'unsubscribed';
    return incoming ?? current ?? 'unrecorded';
}
