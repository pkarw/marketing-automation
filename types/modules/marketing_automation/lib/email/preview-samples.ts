/** Realistic stand-ins so a preview never shows a raw merge tag. */
const SAMPLES: Array<[
    RegExp,
    string
]> = [
    [/\{\{\s*unsubscribeUrl\s*\}\}/g, 'https://example.com/unsubscribe'],
    [/\{\{\s*preferencesUrl\s*\}\}/g, 'https://example.com/preferences'],
    [/\{\{\s*customer\.displayName(?:\s*\|[^}]*)?\s*\}\}/g, 'Ada Lovelace'],
    [/\{\{\s*customer\.email(?:\s*\|[^}]*)?\s*\}\}/g, 'ada@example.com'],
    [/\{\{\s*customer\.firstName(?:\s*\|[^}]*)?\s*\}\}/g, 'Ada'],
    [/\{\{\s*firstName(?:\s*\|[^}]*)?\s*\}\}/g, 'Ada'],
    [/\{\{\s*score\.points(?:\s*\|[^}]*)?\s*\}\}/g, '120'],
    [/\{\{\s*score\.tier(?:\s*\|[^}]*)?\s*\}\}/g, 'Silver'],
    [/\{\{\s*orders\.count(?:\s*\|[^}]*)?\s*\}\}/g, '3'],
    [/\{\{\s*orders\.totalGross(?:\s*\|[^}]*)?\s*\}\}/g, '240'],
    [/\{\{\s*orders\.daysSinceLast(?:\s*\|[^}]*)?\s*\}\}/g, '12'],
    [/\{\{\s*coupon\.code(?:\s*\|[^}]*)?\s*\}\}/g, 'SAVE-8K4P9M'],
    [/\{\{\s*coupon\.expiresAt(?:\s*\|[^}]*)?\s*\}\}/g, '21 Dec 2026'],
];
export function substitutePreviewSamples(html: string): string {
    return SAMPLES.reduce((current, [pattern, sample]) => current.replace(pattern, sample), html);
}
