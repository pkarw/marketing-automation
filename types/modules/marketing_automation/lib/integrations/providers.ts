import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingChannelProviderConfig } from "../../data/entities.js";
import { CHANNEL_PROVIDER_CATALOG, isChannelProvider, isEmailProvider, type ChannelProviderKey } from "./catalog.js";
import { maskSecret } from "./mask.js";
import { fetchWithTimeout, readSnippet } from "./http.js";
import { checkDomainDns } from "./dns-check.js";
type Scope = {
    tenantId: string;
    organizationId: string;
};
export type ProviderPublicView = {
    id: string | null;
    providerKey: ChannelProviderKey;
    channelType: 'email' | 'sms';
    status: 'disconnected' | 'connected' | 'error';
    isDefault: boolean;
    adapterSource: 'om_core' | 'ma_adapter';
    keyMask: string | null;
    webhookConfigured: boolean;
    senderConfig: Record<string, unknown>;
    dnsLastCheckedAt: string | null;
    dnsStatus: Record<string, unknown> | null;
    lastHealthAt: string | null;
    lastError: string | null;
    envSecretDetected: boolean;
};
function hostHasAdapter(providerKey: string): boolean {
    try {
        const registry = globalThis as typeof globalThis & {
            [key: symbol]: {
                has?: (key: string) => boolean;
            } | undefined;
        };
        const singleton = registry[Symbol.for('@open-mercato/communication-channels/adapter-registry')];
        if (singleton && typeof singleton.has === 'function')
            return singleton.has(providerKey) === true;
    }
    catch {
        return false;
    }
    return false;
}
function envSecretDetected(providerKey: string): boolean {
    const key = `OM_MARKETING_ESP_${providerKey.toUpperCase()}_SECRET`;
    return Boolean(process.env[key]?.trim());
}
export async function listChannelProviders(em: EntityManager, scope: Scope, salesChannelId?: string | null): Promise<ProviderPublicView[]> {
    const rows = await findWithDecryption(em, MarketingChannelProviderConfig, {
        ...scope,
        ...(salesChannelId ? { salesChannelId } : {}),
    }, undefined, scope);
    const byKey = new Map(rows.map((row) => [row.providerKey, row]));
    return CHANNEL_PROVIDER_CATALOG.map((entry) => {
        const row = byKey.get(entry.key);
        const native = entry.nativeOmPackage && hostHasAdapter(entry.key);
        return {
            id: row?.id ?? null,
            providerKey: entry.key,
            channelType: entry.channelType,
            status: row?.status ?? 'disconnected',
            isDefault: row?.isDefault === true,
            adapterSource: native ? 'om_core' : 'ma_adapter',
            keyMask: row?.keyMask ?? maskSecret(row?.apiKey ?? row?.smtpPassword ?? null),
            webhookConfigured: Boolean(row?.webhookSecret),
            senderConfig: (row?.senderConfigJson ?? {}) as Record<string, unknown>,
            dnsLastCheckedAt: row?.dnsLastCheckedAt?.toISOString() ?? null,
            dnsStatus: (row?.dnsStatusJson ?? null) as Record<string, unknown> | null,
            lastHealthAt: row?.lastHealthAt?.toISOString() ?? null,
            lastError: row?.lastError ?? null,
            envSecretDetected: envSecretDetected(entry.key),
        };
    });
}
export async function saveChannelProvider(em: EntityManager, scope: Scope, input: {
    providerKey: string;
    salesChannelId?: string | null;
    senderConfig?: Record<string, unknown>;
    apiKey?: string;
    webhookSecret?: string;
    smtpPassword?: string;
    isDefault?: boolean;
    status?: MarketingChannelProviderConfig['status'];
}): Promise<ProviderPublicView> {
    if (!isChannelProvider(input.providerKey)) {
        throw new Error('unknown_provider');
    }
    const catalog = CHANNEL_PROVIDER_CATALOG.find((entry) => entry.key === input.providerKey)!;
    let row = await findOneWithDecryption(em, MarketingChannelProviderConfig, {
        ...scope,
        providerKey: input.providerKey,
        salesChannelId: input.salesChannelId ?? null,
    }, undefined, scope);
    if (!row) {
        row = em.create(MarketingChannelProviderConfig, {
            ...scope,
            salesChannelId: input.salesChannelId ?? null,
            channelType: catalog.channelType,
            providerKey: input.providerKey,
            status: 'disconnected',
        });
        em.persist(row);
    }
    if (input.senderConfig)
        row.senderConfigJson = input.senderConfig;
    if (input.apiKey) {
        row.apiKey = input.apiKey;
        row.keyMask = maskSecret(input.apiKey);
    }
    if (input.webhookSecret)
        row.webhookSecret = input.webhookSecret;
    if (input.smtpPassword) {
        row.smtpPassword = input.smtpPassword;
        row.keyMask = maskSecret(input.smtpPassword);
    }
    if (typeof input.isDefault === 'boolean')
        row.isDefault = input.isDefault;
    if (input.status)
        row.status = input.status;
    row.adapterSource = catalog.nativeOmPackage && hostHasAdapter(catalog.key) ? 'om_core' : 'ma_adapter';
    row.credentialRefId = row.credentialRefId ?? `ma:${catalog.key}:${scope.organizationId}`;
    if (input.isDefault) {
        const siblings = await findWithDecryption(em, MarketingChannelProviderConfig, {
            ...scope,
            channelType: catalog.channelType,
            salesChannelId: input.salesChannelId ?? null,
        }, undefined, scope);
        for (const sibling of siblings) {
            if (sibling.providerKey !== input.providerKey)
                sibling.isDefault = false;
        }
    }
    await em.flush();
    const listed = await listChannelProviders(em, scope, input.salesChannelId);
    return listed.find((item) => item.providerKey === input.providerKey)!;
}
export async function disconnectChannelProvider(em: EntityManager, scope: Scope, providerKey: string, salesChannelId?: string | null): Promise<void> {
    const row = await findOneWithDecryption(em, MarketingChannelProviderConfig, {
        ...scope,
        providerKey,
        salesChannelId: salesChannelId ?? null,
    }, undefined, scope);
    if (!row)
        return;
    row.status = 'disconnected';
    row.isDefault = false;
    row.apiKey = null;
    row.webhookSecret = null;
    row.smtpPassword = null;
    row.keyMask = null;
    await em.flush();
}
export async function testChannelProvider(em: EntityManager, scope: Scope, providerKey: string, salesChannelId?: string | null): Promise<{
    ok: boolean;
    httpStatus: number | null;
    durationMs: number;
    detail: string;
}> {
    const started = Date.now();
    const row = await findOneWithDecryption(em, MarketingChannelProviderConfig, {
        ...scope,
        providerKey,
        salesChannelId: salesChannelId ?? null,
    }, undefined, scope);
    if (!row?.apiKey && !row?.smtpPassword) {
        return { ok: false, httpStatus: null, durationMs: Date.now() - started, detail: 'missing_credentials' };
    }
    try {
        const result = await probeProvider(providerKey, row);
        row.lastHealthAt = new Date();
        row.lastError = result.ok ? null : result.detail;
        if (result.ok && row.status === 'disconnected')
            row.status = 'connected';
        await em.flush();
        return { ...result, durationMs: Date.now() - started };
    }
    catch (error) {
        const detail = error instanceof Error ? error.message : 'health_check_failed';
        row.lastHealthAt = new Date();
        row.lastError = detail;
        await em.flush();
        return { ok: false, httpStatus: null, durationMs: Date.now() - started, detail };
    }
}
async function probeProvider(providerKey: string, row: MarketingChannelProviderConfig): Promise<{
    ok: boolean;
    httpStatus: number | null;
    detail: string;
}> {
    const key = row.apiKey ?? '';
    if (providerKey === 'resend') {
        const response = await fetchWithTimeout('https://api.resend.com/domains', { headers: { Authorization: `Bearer ${key}` } });
        return { ok: response.ok, httpStatus: response.status, detail: response.ok ? 'ok' : await readSnippet(response) };
    }
    if (providerKey === 'postmark') {
        const response = await fetchWithTimeout('https://api.postmarkapp.com/server', { headers: { 'X-Postmark-Server-Token': key, Accept: 'application/json' } });
        return { ok: response.ok, httpStatus: response.status, detail: response.ok ? 'ok' : await readSnippet(response) };
    }
    if (providerKey === 'sendgrid') {
        const response = await fetchWithTimeout('https://api.sendgrid.com/v3/user/profile', { headers: { Authorization: `Bearer ${key}` } });
        return { ok: response.ok, httpStatus: response.status, detail: response.ok ? 'ok' : await readSnippet(response) };
    }
    if (providerKey === 'mailgun') {
        const region = String(row.senderConfigJson?.region ?? 'us');
        const host = region === 'eu' ? 'https://api.eu.mailgun.net' : 'https://api.mailgun.net';
        const response = await fetchWithTimeout(`${host}/v3/domains`, { headers: { Authorization: `Basic ${Buffer.from(`api:${key}`).toString('base64')}` } });
        return { ok: response.ok, httpStatus: response.status, detail: response.ok ? 'ok' : await readSnippet(response) };
    }
    if (providerKey === 'smsapi') {
        const response = await fetchWithTimeout('https://api.smsapi.pl/profile', { headers: { Authorization: `Bearer ${key}` } });
        return { ok: response.ok, httpStatus: response.status, detail: response.ok ? 'ok' : await readSnippet(response) };
    }
    if (providerKey === 'twilio') {
        const sid = String(row.senderConfigJson?.accountSid ?? '');
        const response = await fetchWithTimeout(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}.json`, {
            headers: { Authorization: `Basic ${Buffer.from(`${sid}:${key}`).toString('base64')}` },
        });
        return { ok: response.ok, httpStatus: response.status, detail: response.ok ? 'ok' : await readSnippet(response) };
    }
    if (providerKey === 'vonage') {
        const secret = String(row.senderConfigJson?.apiSecret ?? key);
        const apiKey = String(row.senderConfigJson?.apiKey ?? '');
        const response = await fetchWithTimeout(`https://rest.nexmo.com/account/get-balance?api_key=${encodeURIComponent(apiKey)}&api_secret=${encodeURIComponent(secret)}`);
        return { ok: response.ok, httpStatus: response.status, detail: response.ok ? 'ok' : await readSnippet(response) };
    }
    if (providerKey === 'ses') {
        return { ok: Boolean(key), httpStatus: key ? 200 : 401, detail: key ? 'credentials_present' : 'missing_credentials' };
    }
    if (providerKey === 'smtp') {
        const host = String(row.senderConfigJson?.host ?? '');
        return { ok: Boolean(host && row.smtpPassword), httpStatus: host ? 200 : 400, detail: host ? 'smtp_configured' : 'missing_host' };
    }
    return { ok: false, httpStatus: null, detail: 'unknown_provider' };
}
export async function sendProviderTest(em: EntityManager, scope: Scope, providerKey: string, to: string, salesChannelId?: string | null): Promise<{
    ok: boolean;
    httpStatus: number | null;
    durationMs: number;
    id: string | null;
    detail: string;
}> {
    const started = Date.now();
    const row = await findOneWithDecryption(em, MarketingChannelProviderConfig, {
        ...scope,
        providerKey,
        salesChannelId: salesChannelId ?? null,
    }, undefined, scope);
    if (!row)
        return { ok: false, httpStatus: null, durationMs: Date.now() - started, id: null, detail: 'not_configured' };
    const from = String(row.senderConfigJson?.fromEmail ?? row.senderConfigJson?.senderId ?? 'noreply@example.com');
    try {
        if (providerKey === 'resend' && row.apiKey) {
            const response = await fetchWithTimeout('https://api.resend.com/emails', {
                method: 'POST',
                headers: { Authorization: `Bearer ${row.apiKey}`, 'content-type': 'application/json' },
                body: JSON.stringify({ from, to: [to], subject: 'Marketing Automation test', text: 'Test message from Marketing Automation.' }),
            });
            const body = await response.json().catch(() => ({})) as {
                id?: string;
            };
            return { ok: response.ok, httpStatus: response.status, durationMs: Date.now() - started, id: body.id ?? null, detail: response.ok ? 'sent' : 'rejected' };
        }
        if (providerKey === 'smsapi' && row.apiKey) {
            const response = await fetchWithTimeout('https://api.smsapi.pl/sms.do', {
                method: 'POST',
                headers: { Authorization: `Bearer ${row.apiKey}`, 'content-type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ to, message: 'Test SMS from Marketing Automation', from: String(row.senderConfigJson?.senderId ?? 'INFO'), format: 'json' }),
            });
            return { ok: response.ok, httpStatus: response.status, durationMs: Date.now() - started, id: null, detail: response.ok ? 'sent' : await readSnippet(response) };
        }
        const health = await testChannelProvider(em, scope, providerKey, salesChannelId);
        return { ok: health.ok, httpStatus: health.httpStatus, durationMs: Date.now() - started, id: null, detail: health.detail };
    }
    catch (error) {
        return { ok: false, httpStatus: null, durationMs: Date.now() - started, id: null, detail: error instanceof Error ? error.message : 'send_failed' };
    }
}
export async function runDnsCheckForProvider(em: EntityManager, scope: Scope, providerKey: string, domain: string, salesChannelId?: string | null) {
    if (!isEmailProvider(providerKey))
        throw new Error('dns_email_only');
    const result = await checkDomainDns(domain, providerKey);
    const row = await findOneWithDecryption(em, MarketingChannelProviderConfig, {
        ...scope,
        providerKey,
        salesChannelId: salesChannelId ?? null,
    }, undefined, scope);
    if (row) {
        row.dnsLastCheckedAt = new Date();
        row.dnsStatusJson = result as unknown as Record<string, unknown>;
        await em.flush();
    }
    return result;
}
export async function loadTenantEspSecret(em: EntityManager, scope: Scope, providerKey: string): Promise<string | null> {
    const row = await findOneWithDecryption(em, MarketingChannelProviderConfig, { ...scope, providerKey }, undefined, scope);
    return row?.webhookSecret ?? null;
}
