/**
 * Substitutes `{{path.to.value}}` from the run context into authored copy.
 *
 * Deliberately minimal — no expressions, no conditionals, no loops. Campaign copy is authored
 * by marketers in a text field, and a template language here would be a template language to
 * secure. An unresolved placeholder is left verbatim rather than blanked, so a typo is visible
 * in the sent message instead of producing a silently empty sentence.
 *
 * One addition is a quoted fallback: `{{customer.displayName | default: "there"}}`. It applies
 * when the path is missing, null, an empty string or an object. The fallback is escaped for the
 * sink exactly like a resolved value, so a default cannot inject markup either. A path with no
 * fallback still stays literal — that visibility is the point of the original rule.
 */
const PLACEHOLDER = /\{\{\s*([\w.]+)(?:\s*\|\s*default:\s*(?:"([^"]*)"|'([^']*)'))?\s*\}\}/g;
const HTML_ESCAPES: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
};
function escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (char) => HTML_ESCAPES[char]);
}
function readPath(source: Record<string, unknown>, path: string): unknown {
    let current: unknown = source;
    for (const key of path.split('.')) {
        if (current === null || typeof current !== 'object')
            return undefined;
        current = (current as Record<string, unknown>)[key];
    }
    return current;
}
export type InterpolateSink = 'text' | 'html';
/**
 * Substitutes placeholders, escaping for the sink.
 *
 * `sink: 'html'` is mandatory when the result becomes email HTML. Substituted values include
 * customer-controlled data — a display name is settable from the portal in many deployments — so an
 * unescaped substitution lets a customer inject markup, most usefully a link, into a message
 * delivered from the tenant's own verified sending domain, where it inherits that domain's
 * reputation. Subjects and plain-text bodies are not HTML sinks and are left verbatim.
 */
export function interpolate(template: string, values: Record<string, unknown>, sink: InterpolateSink = 'text'): string {
    return template.replace(PLACEHOLDER, (match, path: string, doubleQuoted?: string, singleQuoted?: string) => {
        const fallback = doubleQuoted !== undefined ? doubleQuoted : singleQuoted;
        const hasFallback = fallback !== undefined;
        const value = readPath(values, path);
        const missing = value === null || value === undefined || value === '' || typeof value === 'object';
        if (missing) {
            if (!hasFallback)
                return match;
            return sink === 'html' ? escapeHtml(fallback) : fallback;
        }
        const rendered = String(value);
        return sink === 'html' ? escapeHtml(rendered) : rendered;
    });
}
/**
 * The paths worth offering an author, and the single source of that list.
 *
 * Not everything in the run context: the context also carries ids and scope, which nobody wants in a
 * sentence. Exported so the AI draft endpoint and the editor's own hint cannot drift from each other —
 * a placeholder that does not resolve renders as literal braces in somebody's inbox.
 */
export const COPY_PLACEHOLDERS = [
    '{{customer.displayName}}',
    '{{customer.email}}',
    '{{score.points}}',
    '{{score.tier}}',
    '{{orders.count}}',
    '{{orders.totalGross}}',
    '{{orders.daysSinceLast}}',
    '{{unsubscribeUrl}}',
    '{{preferencesUrl}}',
] as const;
