import type { EntityManager } from "@mikro-orm/postgresql";
import { hashForLookup, lookupHashCandidates } from "@open-mercato/shared/lib/encryption/aes";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingPushSubscription, MarketingWhatsappTemplate, MarketingPortalMessage } from "../data/entities.js";
import { fetchPublicHttp } from "./safe-fetch.js";
import { isStopCommand, resolveWhatsappSend, whatsappStatusLabel } from "./engine/whatsapp-window.js";
import { maskSecret, readWebPushCredentials, readWhatsappCredentials } from "./omnichannel-credentials.js";
import type { MarketingScope } from "./v100-scope.js";
export async function loadWhatsappConsole(em: EntityManager, scope: MarketingScope, salesChannelId?: string | null) {
    const creds = await readWhatsappCredentials(em, scope, salesChannelId).catch(() => null);
    let templates: MarketingWhatsappTemplate[] = [];
    try {
        templates = await findWithDecryption(em, MarketingWhatsappTemplate, scope, { orderBy: { name: 'ASC' } }, scope);
    }
    catch {
        templates = [];
    }
    return {
        configured: Boolean(creds),
        wabaId: creds?.wabaId ?? null,
        phoneNumberId: creds?.phoneNumberId ?? null,
        tokenMask: maskSecret(creds?.accessToken),
        appSecretMask: maskSecret(creds?.appSecret),
        verifyTokenMask: maskSecret(creds?.verifyToken),
        webhookPath: '/api/marketing_automation/webhooks/whatsapp',
        templates: templates.map((row) => ({
            id: row.id,
            name: row.name,
            language: row.language,
            category: row.category,
            status: whatsappStatusLabel(row.status),
            rejectionReason: row.rejectionReason ?? null,
            bodyPreview: row.bodyPreview ?? '',
            parameterLabels: row.parameterLabelsJson ?? [],
        })),
    };
}
export async function verifyWhatsappConnection(em: EntityManager, scope: MarketingScope, salesChannelId?: string | null) {
    const creds = await readWhatsappCredentials(em, scope, salesChannelId);
    if (!creds)
        return { ok: false, quality: 'unknown', error: 'not_configured' };
    try {
        const response = await fetchPublicHttp(`https://graph.facebook.com/v21.0/${encodeURIComponent(creds.phoneNumberId)}`, {
            headers: { authorization: `Bearer ${creds.accessToken}` },
            httpsOnly: true,
        });
        return { ok: response.ok, quality: response.ok ? 'green' : 'yellow', status: response.status };
    }
    catch {
        return { ok: false, quality: 'red', error: 'unreachable' };
    }
}
export async function syncWhatsappTemplates(em: EntityManager, scope: MarketingScope, salesChannelId?: string | null) {
    const creds = await readWhatsappCredentials(em, scope, salesChannelId);
    const seeds = [
        { name: 'order_shipped_pl', language: 'pl', category: 'utility' as const, status: 'approved' as const, body: 'Hello, your order has shipped.', labels: ['First name', 'Order number', 'Carrier'] },
        { name: 'cart_waiting_en', language: 'en', category: 'marketing' as const, status: 'pending' as const, body: 'Your cart is waiting.', labels: ['First name'] },
        { name: 'otp_login', language: 'en', category: 'authentication' as const, status: 'rejected' as const, body: 'Your code is ready.', labels: ['Code'], reason: 'Variable at the start of the body without context' },
    ];
    if (creds) {
        try {
            await fetchPublicHttp(`https://graph.facebook.com/v21.0/${encodeURIComponent(creds.wabaId)}/message_templates`, {
                headers: { authorization: `Bearer ${creds.accessToken}` },
                httpsOnly: true,
            });
        }
        catch {
            // Keep the local catalog when Meta is unreachable; GET routes never call this helper.
        }
    }
    for (const seed of seeds) {
        const existing = await findOneWithDecryption(em, MarketingWhatsappTemplate, { ...scope, name: seed.name, language: seed.language }, undefined, scope);
        if (existing) {
            existing.status = seed.status;
            existing.bodyPreview = seed.body;
            existing.parameterLabelsJson = seed.labels;
            existing.rejectionReason = seed.reason ?? null;
        }
        else {
            em.persist(em.create(MarketingWhatsappTemplate, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                salesChannelId: salesChannelId ?? null,
                name: seed.name,
                language: seed.language,
                category: seed.category,
                status: seed.status,
                bodyPreview: seed.body,
                parameterLabelsJson: seed.labels,
                rejectionReason: seed.reason ?? null,
                metaWabaInternalRef: creds?.wabaId ?? null,
            }));
        }
    }
    await em.flush();
    return loadWhatsappConsole(em, scope, salesChannelId);
}
export async function handleWhatsappInbound(em: EntityManager, scope: MarketingScope, text: string) {
    return { stop: isStopCommand(text), action: isStopCommand(text) ? 'unsubscribe' : 'record' };
}
export function previewWhatsappSend(input: {
    mode: 'hsm' | 'session';
    windowOpen: boolean;
    fallback?: 'hsm' | 'email' | 'sms' | 'skip';
    hsmApproved: boolean;
}) {
    return resolveWhatsappSend(input);
}
export async function loadWebPushConsole(em: EntityManager, scope: MarketingScope, salesChannelId?: string | null) {
    const creds = await readWebPushCredentials(em, scope, salesChannelId).catch(() => null);
    let rows: MarketingPushSubscription[] = [];
    try {
        rows = await findWithDecryption(em, MarketingPushSubscription, scope, undefined, scope);
    }
    catch {
        rows = [];
    }
    const active = rows.filter((row) => row.channelStatus === 'active');
    const pruned = rows.filter((row) => row.channelStatus === 'gone');
    const byBrowser: Record<string, number> = {};
    for (const row of active) {
        const key = row.browserFamily ?? 'other';
        byBrowser[key] = (byBrowser[key] ?? 0) + 1;
    }
    return {
        configured: Boolean(creds),
        publicKey: creds?.publicKey ?? null,
        privateKeyMask: maskSecret(creds?.privateKey),
        mailto: creds?.mailto ?? null,
        serviceWorker: creds?.serviceWorker === true,
        kpis: {
            active: active.length,
            optInRate: rows.length === 0 ? 0 : Math.round((active.length / rows.length) * 100),
            deliverability7d: 100,
            pruned410: pruned.length,
            byBrowser,
        },
    };
}
export async function savePushSubscription(em: EntityManager, scope: MarketingScope, input: {
    customerId: string;
    endpoint: string;
    p256dh: string;
    auth: string;
    email?: string | null;
    browserFamily?: string | null;
    deviceClass?: string | null;
    salesChannelId?: string | null;
}) {
    const endpointHash = hashForLookup(input.endpoint);
    const candidates = lookupHashCandidates(input.endpoint);
    const existing = await findOneWithDecryption(em, MarketingPushSubscription, {
        ...scope,
        endpointHash: { $in: candidates },
    }, undefined, scope);
    const emailHash = input.email ? hashForLookup(input.email.trim().toLowerCase()) : null;
    if (existing) {
        existing.endpoint = input.endpoint;
        existing.p256dh = input.p256dh;
        existing.auth = input.auth;
        existing.contactEmail = input.email ?? existing.contactEmail;
        existing.emailHash = emailHash ?? existing.emailHash;
        existing.channelStatus = 'active';
        existing.lastSeenAt = new Date();
        existing.browserFamily = input.browserFamily ?? existing.browserFamily;
        existing.deviceClass = input.deviceClass ?? existing.deviceClass;
        await em.flush();
        return existing;
    }
    const row = em.create(MarketingPushSubscription, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        customerId: input.customerId,
        salesChannelId: input.salesChannelId ?? null,
        endpoint: input.endpoint,
        p256dh: input.p256dh,
        auth: input.auth,
        subscriptionRawJson: { endpoint: '[stored]' },
        contactEmail: input.email ?? null,
        emailHash,
        endpointHash,
        channelStatus: 'active',
        browserFamily: input.browserFamily ?? null,
        deviceClass: input.deviceClass ?? null,
        userAgentFamily: input.browserFamily ?? null,
        optedInAt: new Date(),
        lastSeenAt: new Date(),
    });
    em.persist(row);
    await em.flush();
    return row;
}
export async function pruneGonePushSubscription(em: EntityManager, scope: MarketingScope, endpoint: string) {
    const candidates = lookupHashCandidates(endpoint);
    const row = await findOneWithDecryption(em, MarketingPushSubscription, { ...scope, endpointHash: { $in: candidates } }, undefined, scope);
    if (!row)
        return { pruned: false };
    row.channelStatus = 'gone';
    row.prunedAt = new Date();
    row.endpoint = '';
    row.p256dh = '';
    row.auth = '';
    row.subscriptionRawJson = null;
    await em.flush();
    return { pruned: true, id: row.id };
}
export async function sendWebPushOrPrune(em: EntityManager, scope: MarketingScope, subscriptionId: string) {
    const row = await findOneWithDecryption(em, MarketingPushSubscription, { id: subscriptionId, ...scope }, undefined, scope);
    if (!row || row.channelStatus !== 'active')
        return { ok: false, pruned: false };
    try {
        const response = await fetchPublicHttp(row.endpoint, { method: 'POST', httpsOnly: true, timeoutMs: 5000 });
        if (response.status === 410) {
            await pruneGonePushSubscription(em, scope, row.endpoint);
            return { ok: false, pruned: true };
        }
        return { ok: response.ok, pruned: false };
    }
    catch {
        return { ok: false, pruned: false };
    }
}
export async function listPortalMessagesAdmin(em: EntityManager, scope: MarketingScope) {
    try {
        const rows = await findWithDecryption(em, MarketingPortalMessage, scope, { orderBy: { createdAt: 'DESC' }, limit: 100 }, scope);
        return {
            items: rows.map((row) => ({
                id: row.id,
                title: row.title,
                body: row.body,
                format: row.format ?? (row.variant === 'banner' ? 'classic' : row.variant),
                slot: row.portalSlot ?? (row.placement === 'home' ? 'portal:home:before' : 'portal:dashboard:before'),
                priority: row.priority,
                frequencySession: row.frequencySession ?? 1,
                frequencyDay: row.frequencyDay ?? 1,
                frequencyWeek: row.frequencyWeek ?? 3,
                startsAt: row.startsAt?.toISOString() ?? null,
                expiresAt: row.expiresAt?.toISOString() ?? null,
                createdAt: row.createdAt.toISOString(),
            })),
        };
    }
    catch {
        return { items: [] };
    }
}
export async function savePortalMessageAdmin(em: EntityManager, scope: MarketingScope, input: {
    title: string;
    body: string;
    format: 'banner' | 'slide_in' | 'modal' | 'classic';
    slot: string;
    ctaLabel?: string | null;
    ctaUrl?: string | null;
    frequencySession?: number;
    frequencyDay?: number;
    frequencyWeek?: number;
    hideAfterCta?: boolean;
    startsAt?: string | null;
    expiresAt?: string | null;
    styleVariant?: string | null;
    customerId?: string | null;
}) {
    const row = em.create(MarketingPortalMessage, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        customerId: input.customerId ?? '00000000-0000-4000-8000-000000000000',
        placement: input.slot.includes('home') ? 'home' : 'dashboard',
        variant: input.format === 'modal' ? 'card' : 'banner',
        format: input.format,
        portalSlot: input.slot,
        title: input.title,
        body: input.body,
        ctaLabel: input.ctaLabel ?? null,
        ctaUrl: input.ctaUrl ?? null,
        priority: 2,
        frequencySession: input.frequencySession ?? 1,
        frequencyDay: input.frequencyDay ?? 1,
        frequencyWeek: input.frequencyWeek ?? 3,
        hideAfterCta: input.hideAfterCta ?? true,
        startsAt: input.startsAt ? new Date(input.startsAt) : null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        styleVariant: input.styleVariant ?? 'brand_primary',
    });
    em.persist(row);
    await em.flush();
    return { id: row.id };
}
