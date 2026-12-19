import { resolveCname, resolveTxt } from "node:dns/promises";
import { DNS_RECORDS, type EmailProviderKey } from "./catalog.js";
export type DnsRecordStatus = 'verified' | 'warning' | 'syntax' | 'missing' | 'timeout';
export type DnsRecordResult = {
    type: 'SPF' | 'DKIM' | 'DMARC';
    host: string;
    expected: string;
    observed: string | null;
    status: DnsRecordStatus;
    hintKey: string;
};
export type DnsCheckResult = {
    domain: string;
    provider: EmailProviderKey;
    checkedAt: string;
    readyCount: number;
    records: DnsRecordResult[];
};
const CACHE_TTL_MS = 60000;
const LOOKUP_TIMEOUT_MS = 5000;
const cache = new Map<string, {
    at: number;
    result: DnsCheckResult;
}>();
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Object.assign(new Error('DNS timeout'), { code: 'ETIMEOUT' })), ms);
        promise.then((value) => {
            clearTimeout(timer);
            resolve(value);
        }, (error) => {
            clearTimeout(timer);
            reject(error);
        });
    });
}
async function txtRecords(host: string): Promise<string[]> {
    const rows = await withTimeout(resolveTxt(host), LOOKUP_TIMEOUT_MS);
    return rows.map((parts) => parts.join(''));
}
function countSpfLookups(value: string): number {
    return (value.match(/\b(?:include|a|mx|ptr|exists|redirect):/gi) ?? []).length;
}
export async function checkDomainDns(domain: string, provider: EmailProviderKey, now = Date.now()): Promise<DnsCheckResult> {
    const normalized = domain.trim().toLowerCase();
    const cacheKey = `${provider}:${normalized}`;
    const cached = cache.get(cacheKey);
    if (cached && now - cached.at < CACHE_TTL_MS)
        return cached.result;
    const spec = DNS_RECORDS[provider];
    const records: DnsRecordResult[] = [];
    records.push(await checkSpf(normalized, spec.spfInclude));
    records.push(await checkDkim(normalized, spec.dkimHost(normalized), spec.dkimKind));
    records.push(await checkDmarc(normalized));
    const result: DnsCheckResult = {
        domain: normalized,
        provider,
        checkedAt: new Date(now).toISOString(),
        readyCount: records.filter((row) => row.status === 'verified' || row.status === 'warning').length,
        records,
    };
    cache.set(cacheKey, { at: now, result });
    return result;
}
async function checkSpf(domain: string, include: string): Promise<DnsRecordResult> {
    const expected = `v=spf1 ${include} ~all`;
    try {
        const txt = await txtRecords(domain);
        const spf = txt.filter((row) => row.toLowerCase().startsWith('v=spf1'));
        if (spf.length === 0) {
            return { type: 'SPF', host: domain, expected, observed: null, status: 'missing', hintKey: 'marketing_automation.v10.dns.missing' };
        }
        if (spf.length > 1) {
            return { type: 'SPF', host: domain, expected, observed: spf.join(' | '), status: 'syntax', hintKey: 'marketing_automation.v10.dns.duplicateSpf' };
        }
        const value = spf[0];
        const lookups = countSpfLookups(value);
        if (lookups > 10) {
            return { type: 'SPF', host: domain, expected, observed: value, status: 'syntax', hintKey: 'marketing_automation.v10.dns.spfLookups' };
        }
        if (lookups >= 8) {
            return { type: 'SPF', host: domain, expected, observed: value, status: 'warning', hintKey: 'marketing_automation.v10.dns.spfNearLimit' };
        }
        if (!value.toLowerCase().includes(include.toLowerCase()) && !value.toLowerCase().includes('include:')) {
            return { type: 'SPF', host: domain, expected, observed: value, status: 'warning', hintKey: 'marketing_automation.v10.dns.spfMissingInclude' };
        }
        return { type: 'SPF', host: domain, expected, observed: value, status: 'verified', hintKey: 'marketing_automation.v10.dns.ok' };
    }
    catch (error) {
        return dnsFailure('SPF', domain, expected, error);
    }
}
async function checkDkim(domain: string, host: string, kind: 'txt' | 'cname'): Promise<DnsRecordResult> {
    const expected = kind === 'cname' ? `${host} CNAME provider` : 'v=DKIM1; k=rsa; p=…';
    try {
        if (kind === 'cname') {
            const cnames = await withTimeout(resolveCname(host), LOOKUP_TIMEOUT_MS);
            if (cnames.length === 0) {
                return { type: 'DKIM', host, expected, observed: null, status: 'missing', hintKey: 'marketing_automation.v10.dns.missing' };
            }
            return { type: 'DKIM', host, expected, observed: cnames[0] ?? null, status: 'verified', hintKey: 'marketing_automation.v10.dns.ok' };
        }
        const txt = await txtRecords(host);
        const dkim = txt.find((row) => /v=dkim1/i.test(row) || /p=/i.test(row));
        if (!dkim) {
            return { type: 'DKIM', host, expected, observed: txt[0] ?? null, status: txt.length ? 'syntax' : 'missing', hintKey: txt.length ? 'marketing_automation.v10.dns.dkimSyntax' : 'marketing_automation.v10.dns.missing' };
        }
        return { type: 'DKIM', host, expected, observed: dkim, status: 'verified', hintKey: 'marketing_automation.v10.dns.ok' };
    }
    catch (error) {
        return dnsFailure('DKIM', host, expected, error);
    }
}
async function checkDmarc(domain: string): Promise<DnsRecordResult> {
    const host = `_dmarc.${domain}`;
    const expected = 'v=DMARC1; p=quarantine; rua=mailto:dmarc@' + domain;
    try {
        const txt = await txtRecords(host);
        const dmarc = txt.find((row) => row.toLowerCase().startsWith('v=dmarc1'));
        if (!dmarc) {
            return { type: 'DMARC', host, expected, observed: null, status: 'missing', hintKey: 'marketing_automation.v10.dns.missing' };
        }
        if (/;\s*p=none\b/i.test(dmarc) || /\bp=none\b/i.test(dmarc)) {
            return { type: 'DMARC', host, expected, observed: dmarc, status: 'warning', hintKey: 'marketing_automation.v10.dns.dmarcNone' };
        }
        return { type: 'DMARC', host, expected, observed: dmarc, status: 'verified', hintKey: 'marketing_automation.v10.dns.ok' };
    }
    catch (error) {
        return dnsFailure('DMARC', host, expected, error);
    }
}
function dnsFailure(type: DnsRecordResult['type'], host: string, expected: string, error: unknown): DnsRecordResult {
    const code = typeof error === 'object' && error && 'code' in error ? String((error as {
        code?: string;
    }).code) : '';
    if (code === 'ETIMEOUT') {
        return { type, host, expected, observed: null, status: 'timeout', hintKey: 'marketing_automation.v10.dns.timeout' };
    }
    return { type, host, expected, observed: null, status: 'missing', hintKey: 'marketing_automation.v10.dns.missing' };
}
export function __resetDnsCacheForTests(): void {
    cache.clear();
}
