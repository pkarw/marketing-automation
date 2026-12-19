import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingAnalyticsUtmConfig, MarketingConsent } from "../../data/entities.js";
import { DEFAULT_UTM_TEMPLATE, previewTaggedUrl, type UtmTemplate } from "./utm.js";
import { maskSecret } from "./mask.js";
import { fetchWithTimeout, readSnippet } from "./http.js";
import { assertPublicHttpUrl } from "../ssrf-guard.js";
type Scope = {
    tenantId: string;
    organizationId: string;
};
const DEFAULT_EVENTS = { email_sent: true, email_clicked: true, form_submitted: true, journey_converted: true };
export async function loadAnalyticsConfig(em: EntityManager, scope: Scope, salesChannelId?: string | null) {
    let row = await findOneWithDecryption(em, MarketingAnalyticsUtmConfig, {
        ...scope,
        salesChannelId: salesChannelId ?? null,
    }, undefined, scope);
    if (!row && salesChannelId) {
        row = await findOneWithDecryption(em, MarketingAnalyticsUtmConfig, { ...scope, salesChannelId: null }, undefined, scope);
    }
    const template = (row?.utmTemplateJson ?? DEFAULT_UTM_TEMPLATE) as UtmTemplate;
    return {
        inherited: Boolean(salesChannelId && row && row.salesChannelId == null),
        utmEnabled: row?.utmEnabled === true,
        preserveManualUtm: row?.preserveManualUtm !== false,
        channels: (row?.utmChannelsJson ?? { email: true, sms: true, portal: true }) as Record<string, boolean>,
        template,
        previewUrl: previewTaggedUrl('https://store.example.com/collection', template, { channel: 'email', campaignName: 'spring 2026', variant: 'variant_b' }, row?.preserveManualUtm !== false),
        ga4: {
            enabled: row?.ga4Enabled === true,
            measurementId: row?.ga4MeasurementId ?? null,
            secretMask: row?.ga4SecretMask ?? maskSecret(row?.ga4ApiSecret ?? null),
            sent24h: row?.ga4Sent24h ?? 0,
            errors24h: row?.ga4Errors24h ?? 0,
        },
        posthog: {
            enabled: row?.posthogEnabled === true,
            region: row?.posthogRegion ?? 'eu',
            host: row?.posthogHost ?? null,
            keyMask: row?.posthogKeyMask ?? maskSecret(row?.posthogApiKey ?? null),
            sent24h: row?.posthogSent24h ?? 0,
            errors24h: row?.posthogErrors24h ?? 0,
        },
        events: (row?.eventsJson ?? DEFAULT_EVENTS) as Record<string, boolean>,
        consentRequired: true,
    };
}
export async function saveAnalyticsConfig(em: EntityManager, scope: Scope, input: {
    salesChannelId?: string | null;
    utmEnabled?: boolean;
    preserveManualUtm?: boolean;
    channels?: Record<string, boolean>;
    template?: UtmTemplate;
    ga4Enabled?: boolean;
    ga4MeasurementId?: string;
    ga4ApiSecret?: string;
    posthogEnabled?: boolean;
    posthogApiKey?: string;
    posthogRegion?: 'eu' | 'us' | 'self';
    posthogHost?: string;
    events?: Record<string, boolean>;
}) {
    if (input.posthogRegion === 'self' && input.posthogHost) {
        await assertPublicHttpUrl(input.posthogHost, undefined, { httpsOnly: true });
    }
    let row = await findOneWithDecryption(em, MarketingAnalyticsUtmConfig, {
        ...scope,
        salesChannelId: input.salesChannelId ?? null,
    }, undefined, scope);
    if (!row) {
        row = em.create(MarketingAnalyticsUtmConfig, { ...scope, salesChannelId: input.salesChannelId ?? null });
        em.persist(row);
    }
    if (typeof input.utmEnabled === 'boolean')
        row.utmEnabled = input.utmEnabled;
    if (typeof input.preserveManualUtm === 'boolean')
        row.preserveManualUtm = input.preserveManualUtm;
    if (input.channels)
        row.utmChannelsJson = input.channels;
    if (input.template)
        row.utmTemplateJson = input.template as unknown as Record<string, unknown>;
    if (typeof input.ga4Enabled === 'boolean')
        row.ga4Enabled = input.ga4Enabled;
    if (input.ga4MeasurementId)
        row.ga4MeasurementId = input.ga4MeasurementId;
    if (input.ga4ApiSecret) {
        row.ga4ApiSecret = input.ga4ApiSecret;
        row.ga4SecretMask = maskSecret(input.ga4ApiSecret);
    }
    if (typeof input.posthogEnabled === 'boolean')
        row.posthogEnabled = input.posthogEnabled;
    if (input.posthogApiKey) {
        row.posthogApiKey = input.posthogApiKey;
        row.posthogKeyMask = maskSecret(input.posthogApiKey);
    }
    if (input.posthogRegion)
        row.posthogRegion = input.posthogRegion;
    if (input.posthogHost !== undefined)
        row.posthogHost = input.posthogHost;
    if (input.events)
        row.eventsJson = input.events;
    await em.flush();
    return loadAnalyticsConfig(em, scope, input.salesChannelId);
}
export async function disconnectAnalyticsBridge(em: EntityManager, scope: Scope, bridge: 'ga4' | 'posthog', salesChannelId?: string | null) {
    const row = await findOneWithDecryption(em, MarketingAnalyticsUtmConfig, { ...scope, salesChannelId: salesChannelId ?? null }, undefined, scope);
    if (!row)
        return;
    if (bridge === 'ga4') {
        row.ga4Enabled = false;
        row.ga4ApiSecret = null;
        row.ga4SecretMask = null;
    }
    else {
        row.posthogEnabled = false;
        row.posthogApiKey = null;
        row.posthogKeyMask = null;
    }
    await em.flush();
}
function posthogEndpoint(row: MarketingAnalyticsUtmConfig): string {
    if (row.posthogRegion === 'self' && row.posthogHost)
        return `${row.posthogHost.replace(/\/$/, '')}/capture/`;
    if (row.posthogRegion === 'us')
        return 'https://us.i.posthog.com/capture/';
    return 'https://eu.i.posthog.com/capture/';
}
export async function testAnalyticsBridge(em: EntityManager, scope: Scope, bridge: 'ga4' | 'posthog', salesChannelId?: string | null) {
    const row = await findOneWithDecryption(em, MarketingAnalyticsUtmConfig, { ...scope, salesChannelId: salesChannelId ?? null }, undefined, scope);
    if (!row)
        return { ok: false, httpStatus: null, durationMs: 0, detail: 'not_configured' };
    const started = Date.now();
    try {
        if (bridge === 'ga4') {
            if (!row.ga4MeasurementId || !row.ga4ApiSecret)
                return { ok: false, httpStatus: null, durationMs: 0, detail: 'missing_credentials' };
            const url = `https://www.google-analytics.com/debug/mp/collect?measurement_id=${encodeURIComponent(row.ga4MeasurementId)}&api_secret=${encodeURIComponent(row.ga4ApiSecret)}`;
            const response = await fetchWithTimeout(url, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ client_id: 'ma.test', events: [{ name: 'email_sent', params: { debug_mode: 1 } }] }),
            });
            row.ga4Sent24h += response.ok ? 1 : 0;
            row.ga4Errors24h += response.ok ? 0 : 1;
            await em.flush();
            return { ok: response.ok, httpStatus: response.status, durationMs: Date.now() - started, detail: response.ok ? 'ok' : await readSnippet(response) };
        }
        if (!row.posthogApiKey)
            return { ok: false, httpStatus: null, durationMs: 0, detail: 'missing_credentials' };
        const response = await fetchWithTimeout(posthogEndpoint(row), {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ api_key: row.posthogApiKey, event: 'email_sent', distinct_id: 'ma.test' }),
        });
        row.posthogSent24h += response.ok ? 1 : 0;
        row.posthogErrors24h += response.ok ? 0 : 1;
        await em.flush();
        return { ok: response.ok, httpStatus: response.status, durationMs: Date.now() - started, detail: response.ok ? 'ok' : await readSnippet(response) };
    }
    catch (error) {
        return { ok: false, httpStatus: null, durationMs: Date.now() - started, detail: error instanceof Error ? error.message : 'test_failed' };
    }
}
export async function contactHasAnalyticsConsent(em: EntityManager, scope: Scope, subjectEntityId: string): Promise<boolean> {
    const row = await findOneWithDecryption(em, MarketingConsent, { ...scope, subjectEntityId, channel: 'email' }, undefined, scope);
    if (!row)
        return false;
    return row.state === 'subscribed';
}
export async function loadGlobalUtmForSend(em: EntityManager, scope: Scope, salesChannelId?: string | null) {
    const config = await loadAnalyticsConfig(em, scope, salesChannelId);
    if (!config.utmEnabled || config.channels.email === false)
        return null;
    return config;
}
