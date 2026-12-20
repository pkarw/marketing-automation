import { createHmac, randomUUID } from "node:crypto";
import type { EntityManager } from "@mikro-orm/postgresql";
import { fetchPublicHttp } from "./safe-fetch.js";
import { WEBHOOK_CATALOG, getWebhookEvent } from "./engine/webhook-catalog.js";
import { maskSecret, readWebhookSigningSecret } from "./omnichannel-credentials.js";
import { timingSafeEqualText } from "./timing-safe.js";
import type { MarketingScope } from "./v100-scope.js";
const HISTORY: Array<Record<string, unknown>> = [];
export function listWebhookCatalog() {
    return { items: WEBHOOK_CATALOG, version: '1.0.0', deprecations: [] as string[] };
}
export function inspectWebhookEvent(id: string) {
    return getWebhookEvent(id);
}
export function buildOpenApiDocument() {
    return {
        openapi: '3.1.0',
        info: { title: 'Open Mercato Marketing Automation API', version: '1.0.0' },
        paths: {
            '/api/marketing_automation/v1/playbooks': { get: { summary: 'List playbooks', security: [{ acl: ['marketing_automation.playbooks.view'] }] } },
            '/api/marketing_automation/v1/sla': { get: { summary: 'Read SLA snapshot', security: [{ acl: ['marketing_automation.operations.view'] }] } },
            '/api/marketing_automation/v1/openapi': { get: { summary: 'Download OpenAPI 3.1', security: [{ acl: ['marketing_automation.developers.view'] }] } },
            '/api/marketing_automation/playbooks': { get: { summary: 'Playbook gallery' } },
            '/api/marketing_automation/sla': { get: { summary: 'SLA console' } },
            '/api/marketing_automation/developers/webhooks': { get: { summary: 'Webhook catalog' } },
        },
    };
}
export function signWebhookPayload(secret: string, timestamp: string, body: string): string {
    return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}
export async function dryRunWebhook(em: EntityManager, scope: MarketingScope, eventId: string, presetId?: string) {
    const event = getWebhookEvent(eventId);
    if (!event)
        throw new Error('Unknown event');
    const preset = event.presets.find((item) => item.id === presetId) ?? event.presets[0];
    const secret = (await readWebhookSigningSecret(em, scope).catch(() => null)) ?? 'local-dry-run-secret';
    const timestamp = String(Math.floor(Date.now() / 1000));
    const body = JSON.stringify(preset?.payload ?? { event: eventId });
    const signature = signWebhookPayload(secret, timestamp, body);
    return {
        event: event.id,
        payload: preset?.payload ?? {},
        headers: {
            'X-OM-Marketing-Signature': signature,
            'X-OM-Marketing-Timestamp': timestamp,
            'X-OM-Marketing-Event-Id': randomUUID(),
        },
        secretMask: maskSecret(secret),
        verified: timingSafeEqualText(signature, signWebhookPayload(secret, timestamp, body)),
    };
}
export async function sendTestWebhook(em: EntityManager, scope: MarketingScope, input: {
    eventId: string;
    presetId?: string;
    url: string;
}) {
    const preview = await dryRunWebhook(em, scope, input.eventId, input.presetId);
    const started = Date.now();
    try {
        const response = await fetchPublicHttp(input.url, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                ...preview.headers,
            },
            body: JSON.stringify(preview.payload),
            timeoutMs: 5000,
            httpsOnly: true,
        });
        const text = (await response.text()).slice(0, 4096);
        const result = {
            status: response.status,
            durationMs: Date.now() - started,
            body: text,
            ...preview,
        };
        HISTORY.unshift({ at: new Date().toISOString(), eventId: input.eventId, url: input.url, status: response.status, durationMs: result.durationMs });
        HISTORY.splice(10);
        return result;
    }
    catch (error) {
        const result = {
            status: 504,
            durationMs: Date.now() - started,
            body: error instanceof Error ? error.message : 'timeout',
            ...preview,
        };
        HISTORY.unshift({ at: new Date().toISOString(), eventId: input.eventId, url: input.url, status: 504, durationMs: result.durationMs });
        HISTORY.splice(10);
        return result;
    }
}
export function listWebhookTestHistory() {
    return { items: HISTORY };
}
