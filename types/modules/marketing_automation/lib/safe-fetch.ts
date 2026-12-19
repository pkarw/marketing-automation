import { assertPublicHttpUrl, SsrfError, type DnsLookup } from "./ssrf-guard.js";
export const OUTBOUND_FETCH_TIMEOUT_MS = 10000;
export type SafeFetchInit = {
    method?: string;
    headers?: Record<string, string>;
    body?: string;
    timeoutMs?: number;
    httpsOnly?: boolean;
    resolve?: DnsLookup;
};
/**
 * Outbound HTTP that cannot be pointed at the private network, followed through a
 * redirect, or left hanging. Callers treat a 3xx as a blocked hop rather than
 * chasing `Location` onto an address the first check never saw.
 */
export async function fetchPublicHttp(rawUrl: string, init: SafeFetchInit = {}): Promise<Response> {
    const url = await assertPublicHttpUrl(rawUrl, init.resolve, { httpsOnly: init.httpsOnly === true });
    const timeoutMs = init.timeoutMs ?? OUTBOUND_FETCH_TIMEOUT_MS;
    const response = await fetch(url, {
        method: init.method ?? 'GET',
        headers: init.headers,
        body: init.body,
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
    });
    if (response.status >= 300 && response.status < 400) {
        throw new SsrfError('webhook redirect blocked');
    }
    return response;
}
