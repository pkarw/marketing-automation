import { fetchPublicHttp } from "../safe-fetch.js";
const HEALTH_TIMEOUT_MS = 10000;
function headerRecord(headers: RequestInit['headers']): Record<string, string> | undefined {
    if (!headers)
        return undefined;
    if (headers instanceof Headers)
        return Object.fromEntries(headers.entries());
    if (Array.isArray(headers))
        return Object.fromEntries(headers);
    return Object.fromEntries(Object.entries(headers).map(([key, value]) => [key, String(value)]));
}
function bodyText(body: RequestInit['body']): string | undefined {
    if (body == null)
        return undefined;
    if (typeof body === 'string')
        return body;
    if (body instanceof URLSearchParams)
        return body.toString();
    throw new Error('unsupported_request_body');
}
export async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = HEALTH_TIMEOUT_MS): Promise<Response> {
    return fetchPublicHttp(url, {
        method: init.method,
        headers: headerRecord(init.headers),
        body: bodyText(init.body),
        timeoutMs,
        httpsOnly: true,
    });
}
export async function readSnippet(response: Response, max = 240): Promise<string> {
    const text = await response.text().catch(() => '');
    return text.slice(0, max);
}
