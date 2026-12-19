import { isIP } from "node:net";
import { lookup } from "node:dns/promises";
/**
 * Blocks a webhook step from calling the machine it is running on, the private network,
 * or the cloud metadata address.
 *
 * DNS is resolved BEFORE the connection, and every answer has to be public. Redirects are
 * not followed by the caller: each Location is checked again with this function.
 */
export type DnsLookup = (hostname: string) => Promise<string[]>;
const BLOCKED_HOSTS = new Set(['localhost', 'localhost.localdomain', 'metadata.google.internal']);
export class SsrfError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'SsrfError';
    }
}
export function isBlockedIp(address: string): boolean {
    const ip = address.trim().toLowerCase().replace(/^\[|\]$/g, '');
    if (ip.includes('%'))
        return true;
    if (ip === '::1' || ip === '0:0:0:0:0:0:0:1')
        return true;
    if (ip.startsWith('::ffff:'))
        return isBlockedIp(ip.slice('::ffff:'.length));
    if (ip.includes(':'))
        return isBlockedIpv6(ip);
    return isBlockedIpv4(ip);
}
function isBlockedIpv4(ip: string): boolean {
    const parts = ip.split('.').map((part) => Number(part));
    if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255))
        return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127)
        return true;
    if (a === 169 && b === 254)
        return true;
    if (a === 172 && b >= 16 && b <= 31)
        return true;
    if (a === 192 && b === 168)
        return true;
    if (a === 100 && b >= 64 && b <= 127)
        return true;
    if (a >= 224)
        return true;
    return false;
}
function isBlockedIpv6(ip: string): boolean {
    if (ip === '::' || ip === '::0')
        return true;
    const first = ip.split(':').find((part) => part.length > 0) ?? '0';
    const value = Number.parseInt(first, 16);
    if (!Number.isFinite(value))
        return true;
    // fe80::/10 link-local, fc00::/7 unique local, ff00::/8 multicast.
    if ((value & 0xffc0) === 0xfe80)
        return true;
    if ((value & 0xfe00) === 0xfc00)
        return true;
    if ((value & 0xff00) === 0xff00)
        return true;
    return false;
}
export async function assertPublicHttpUrl(raw: string, resolve: DnsLookup = resolvePublic, options: {
    httpsOnly?: boolean;
} = {}): Promise<URL> {
    const lookupHost = resolve ?? resolvePublic;
    let url: URL;
    try {
        url = new URL(raw);
    }
    catch {
        throw new SsrfError('webhook url is not a url');
    }
    if (options.httpsOnly) {
        if (url.protocol !== 'https:')
            throw new SsrfError('webhook url scheme is not https');
    }
    else if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new SsrfError('webhook url scheme is not http(s)');
    }
    if (url.username || url.password)
        throw new SsrfError('webhook url must not carry credentials');
    const host = url.hostname.replace(/\.$/, '').toLowerCase();
    if (!host || BLOCKED_HOSTS.has(host))
        throw new SsrfError('webhook url host is blocked');
    if (isIP(host)) {
        if (isBlockedIp(host))
            throw new SsrfError('webhook url address is blocked');
        return url;
    }
    const answers = await lookupHost(host);
    if (answers.length === 0)
        throw new SsrfError('webhook url did not resolve');
    for (const answer of answers) {
        if (isBlockedIp(answer))
            throw new SsrfError('webhook url resolved to a blocked address');
    }
    return url;
}
async function resolvePublic(hostname: string): Promise<string[]> {
    const records = await lookup(hostname, { all: true, verbatim: true });
    return records.map((record) => record.address);
}
