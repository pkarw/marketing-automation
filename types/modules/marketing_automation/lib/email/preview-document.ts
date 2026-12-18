/**
 * Makes a preview document load same-origin images.
 *
 * An iframe `srcdoc` has a null origin, so a relative `/api/attachments/file/...` never resolves and
 * the browser will not send the session cookie. Rewriting those URLs to the app origin, and adding
 * a base URL, lets the image request leave as a normal same-origin GET. Scripts stay off.
 */
export function preparePreviewDocument(html: string, origin: string): string {
    const base = origin.replace(/\/$/, '');
    if (!base)
        return html;
    const rewritten = html.replace(/(\s(?:src|href)=["'])(\/(?!\/)[^"']*)/gi, (_match, prefix: string, path: string) => `${prefix}${base}${path}`);
    const baseTag = `<base href="${base}/">`;
    if (/<head[^>]*>/i.test(rewritten)) {
        return rewritten.replace(/<head[^>]*>/i, (head) => `${head}${baseTag}`);
    }
    return `${baseTag}${rewritten}`;
}
