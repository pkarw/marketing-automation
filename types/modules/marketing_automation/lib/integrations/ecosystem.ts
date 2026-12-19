import { createHmac, randomBytes } from "node:crypto";
import { timingSafeEqualText } from "../timing-safe.js";
import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { hashForLookup, lookupHashCandidates } from "@open-mercato/shared/lib/encryption/aes";
import { MarketingEcosystemConnectorConfig, MarketingEcosystemDelivery } from "../../data/entities.js";
import { ECOSYSTEM_CONNECTOR_KEYS, SLACK_HOSTS, TEAMS_HOST_SUFFIXES, type EcosystemConnectorKey } from "./catalog.js";
import { maskSecret, maskUrl } from "./mask.js";
import { fetchWithTimeout, readSnippet } from "./http.js";
import { assertPublicHttpUrl } from "../ssrf-guard.js";
type Scope = {
    tenantId: string;
    organizationId: string;
};
export const AUTOMATION_EVENTS = [
    { key: 'lead_captured', group: 'crm' },
    { key: 'form_submitted', group: 'crm' },
    { key: 'deal_won', group: 'crm' },
    { key: 'consent_changed', group: 'crm' },
    { key: 'cart_abandoned', group: 'commerce' },
    { key: 'rfm_at_risk', group: 'commerce' },
    { key: 'coupon_redeemed', group: 'commerce' },
    { key: 'campaign_error', group: 'ops' },
    { key: 'journey_step_reached', group: 'ops' },
] as const;
function assertConnectorUrl(connector: EcosystemConnectorKey, url: string): void {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:')
        throw new Error('https_required');
    if (connector === 'slack' && !SLACK_HOSTS.includes(parsed.hostname))
        throw new Error('untrusted_slack_host');
    if (connector === 'teams' && !TEAMS_HOST_SUFFIXES.some((suffix) => parsed.hostname.endsWith(suffix))) {
        throw new Error('untrusted_teams_host');
    }
}
export async function listEcosystemConnectors(em: EntityManager, scope: Scope) {
    const rows = await findWithDecryption(em, MarketingEcosystemConnectorConfig, scope, undefined, scope);
    const deliveries = await findWithDecryption(em, MarketingEcosystemDelivery, scope, { orderBy: { createdAt: 'desc' }, limit: 50 }, scope);
    return {
        connectors: ECOSYSTEM_CONNECTOR_KEYS.map((key) => {
            const row = rows.find((item) => item.connectorType === key);
            return {
                id: row?.id ?? null,
                connectorType: key,
                status: row?.paused ? 'paused' : (row?.status ?? 'disconnected'),
                channelName: typeof row?.channelMetaJson?.channelName === 'string' ? row.channelMetaJson.channelName : null,
                webhookMask: maskUrl(row?.webhookUrl ?? null),
                secretMask: row?.secretMask ?? maskSecret(row?.hmacSecret ?? row?.botToken ?? null),
                inboundConfigured: Boolean(row?.inboundTokenHash),
                inboundMask: row?.inboundToken ? maskSecret(row.inboundToken) : null,
                events: Array.isArray(row?.channelMetaJson?.events) ? row?.channelMetaJson?.events : [],
                lastError: row?.lastError ?? null,
            };
        }),
        deliveries: deliveries.map((row) => ({
            id: row.id,
            connectorId: row.connectorId,
            eventKey: row.eventKey,
            eventLabel: row.eventLabel,
            targetHost: row.targetHost,
            httpStatus: row.httpStatus,
            durationMs: row.durationMs,
            attempts: row.attempts,
            signaturePreview: row.signaturePreview,
            createdAt: row.createdAt.toISOString(),
            error: row.error,
        })),
    };
}
export async function connectEcosystemConnector(em: EntityManager, scope: Scope, input: {
    connectorType: EcosystemConnectorKey;
    webhookUrl?: string;
    botToken?: string;
    hmacSecret?: string;
    channelName?: string;
    events?: string[];
    mode?: string;
}) {
    if (input.webhookUrl) {
        assertConnectorUrl(input.connectorType, input.webhookUrl);
        if (input.connectorType === 'n8n' || input.connectorType === 'make' || input.connectorType === 'zapier') {
            await assertPublicHttpUrl(input.webhookUrl, undefined, { httpsOnly: true });
        }
    }
    let row = await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { ...scope, connectorType: input.connectorType }, undefined, scope);
    if (!row) {
        row = em.create(MarketingEcosystemConnectorConfig, { ...scope, connectorType: input.connectorType, status: 'disconnected' });
        em.persist(row);
    }
    if (input.webhookUrl)
        row.webhookUrl = input.webhookUrl;
    if (input.botToken)
        row.botToken = input.botToken;
    const secret = input.hmacSecret ?? row.hmacSecret ?? randomBytes(24).toString('hex');
    row.hmacSecret = secret;
    row.secretMask = maskSecret(secret);
    row.channelMetaJson = {
        ...(row.channelMetaJson ?? {}),
        channelName: input.channelName ?? row.channelMetaJson?.channelName ?? null,
        events: input.events ?? row.channelMetaJson?.events ?? [],
        mode: input.mode ?? row.channelMetaJson?.mode ?? 'webhook',
    };
    row.status = 'connected';
    row.paused = false;
    row.credentialRefId = row.credentialRefId ?? `ma:eco:${input.connectorType}:${scope.organizationId}`;
    await em.flush();
    return { id: row.id, secretOnce: input.hmacSecret ? null : secret, secretMask: row.secretMask };
}
export async function disconnectEcosystemConnector(em: EntityManager, scope: Scope, connectorType: EcosystemConnectorKey) {
    const row = await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { ...scope, connectorType }, undefined, scope);
    if (!row)
        return;
    row.status = 'disconnected';
    row.paused = false;
    row.webhookUrl = null;
    row.botToken = null;
    row.hmacSecret = null;
    row.inboundToken = null;
    row.inboundTokenHash = null;
    row.secretMask = null;
    await em.flush();
}
export async function setConnectorPaused(em: EntityManager, scope: Scope, id: string, paused: boolean) {
    const row = await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { ...scope, id }, undefined, scope);
    if (!row)
        throw new Error('not_found');
    row.paused = paused;
    row.status = paused ? 'paused' : 'connected';
    await em.flush();
}
export async function generateInboundToken(em: EntityManager, scope: Scope, connectorType: EcosystemConnectorKey) {
    let row = await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { ...scope, connectorType }, undefined, scope);
    if (!row) {
        row = em.create(MarketingEcosystemConnectorConfig, { ...scope, connectorType, status: 'connected' });
        em.persist(row);
    }
    const token = `ma_tkn_${randomBytes(18).toString('hex')}`;
    row.inboundToken = token;
    row.inboundTokenHash = hashForLookup(token, 'marketing_automation.inbound');
    row.status = 'connected';
    await em.flush();
    return { token, mask: maskSecret(token) };
}
export async function revokeInboundToken(em: EntityManager, scope: Scope, connectorType: EcosystemConnectorKey) {
    const row = await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { ...scope, connectorType }, undefined, scope);
    if (!row)
        return;
    row.inboundToken = null;
    row.inboundTokenHash = null;
    await em.flush();
}
export async function findConnectorByInboundToken(em: EntityManager, token: string) {
    const candidates = lookupHashCandidates(token, 'marketing_automation.inbound');
    const placeholders = candidates.map(() => '?').join(', ');
    const rows = await em.getConnection().execute(`select id, tenant_id, organization_id from marketing_ecosystem_connector_configs where inbound_token_hash in (${placeholders})`, candidates) as Array<{
        id: string;
        tenant_id: string;
        organization_id: string;
    }>;
    for (const row of rows) {
        const decrypted = await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, {
            id: row.id,
            tenantId: row.tenant_id,
            organizationId: row.organization_id,
        }, undefined, { tenantId: row.tenant_id, organizationId: row.organization_id });
        if (decrypted?.inboundToken && timingSafeEqualText(decrypted.inboundToken, token))
            return decrypted;
    }
    return null;
}
export async function sendEcosystemTest(em: EntityManager, scope: Scope, connectorId: string) {
    const row = await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { ...scope, id: connectorId }, undefined, scope);
    if (!row?.webhookUrl)
        throw new Error('not_configured');
    const started = Date.now();
    const payload = {
        event: 'marketing_automation.test',
        tenantScoped: true,
        occurredAt: new Date().toISOString(),
        sample: { contactName: 'Anna Kowalska', orderValue: '4850.00' },
    };
    const body = JSON.stringify(row.connectorType === 'slack' ? slackTestPayload() : row.connectorType === 'teams' ? teamsTestPayload() : payload);
    const secret = row.hmacSecret ?? '';
    const signature = createHmac('sha256', secret).update(body).digest('hex');
    let httpStatus: number | null = null;
    let responseBody = '';
    let error: string | null = null;
    try {
        const response = await fetchWithTimeout(row.webhookUrl, {
            method: 'POST',
            headers: {
                'content-type': 'application/json',
                'X-OM-Signature-256': `sha256=${signature}`,
            },
            body,
        });
        httpStatus = response.status;
        responseBody = await readSnippet(response);
    }
    catch (caught) {
        error = caught instanceof Error ? caught.message : 'delivery_failed';
    }
    const durationMs = Date.now() - started;
    const host = (() => { try {
        return new URL(row.webhookUrl!).host;
    }
    catch {
        return null;
    } })();
    em.persist(em.create(MarketingEcosystemDelivery, {
        ...scope,
        connectorId: row.id,
        eventKey: 'test',
        eventLabel: 'Test event',
        targetHost: host,
        httpStatus,
        durationMs,
        attempts: 1,
        signaturePreview: signature.slice(0, 12),
        responseBody,
        error,
    }));
    await em.flush();
    return { httpStatus, durationMs, signaturePreview: signature.slice(0, 12), body: responseBody, error };
}
export async function retryDelivery(em: EntityManager, scope: Scope, deliveryId: string) {
    const delivery = await findOneWithDecryption(em, MarketingEcosystemDelivery, { ...scope, id: deliveryId }, undefined, scope);
    if (!delivery)
        throw new Error('not_found');
    const result = await sendEcosystemTest(em, scope, delivery.connectorId);
    delivery.attempts += 1;
    await em.flush();
    return result;
}
export function slackTestPayload() {
    return {
        text: '[TEST] Marketing Automation',
        blocks: [
            { type: 'header', text: { type: 'plain_text', text: '[TEST] VIP order' } },
            { type: 'section', fields: [{ type: 'mrkdwn', text: '*Customer*\nAnna Kowalska' }, { type: 'mrkdwn', text: '*Order*\n4 850,00 PLN' }] },
        ],
    };
}
export function teamsTestPayload() {
    return {
        type: 'message',
        attachments: [{
                contentType: 'application/vnd.microsoft.card.adaptive',
                content: {
                    type: 'AdaptiveCard',
                    version: '1.4',
                    body: [
                        { type: 'TextBlock', text: '[TEST] VIP order', weight: 'Bolder' },
                        { type: 'FactSet', facts: [{ title: 'Customer', value: 'Anna Kowalska' }, { title: 'Order', value: '4 850,00 PLN' }] },
                    ],
                },
            }],
    };
}
export function buildBlueprint(platform: 'n8n' | 'make' | 'zapier', inboundUrl: string, events: string[]) {
    if (platform === 'n8n') {
        return {
            name: 'Open Mercato Marketing Automation',
            nodes: [
                { name: 'Webhook', type: 'n8n-nodes-base.webhook', parameters: { path: 'om-leads', httpMethod: 'POST' } },
                { name: 'CRM', type: 'n8n-nodes-base.httpRequest', parameters: { url: inboundUrl } },
            ],
            events,
        };
    }
    if (platform === 'make') {
        return {
            name: 'Open Mercato Marketing Automation',
            flow: [{ module: 'gateway:CustomWebHook' }, { module: 'http:ActionSendData', url: inboundUrl }],
            events,
        };
    }
    return {
        platform: 'zapier',
        webhookUrl: inboundUrl,
        events,
        hint: 'Use Webhooks by Zapier and send one test event to capture fields.',
    };
}
export function buildSlackCard(input: {
    title: string;
    color: string;
    fields: Array<{
        label: string;
        value: string;
    }>;
    ctaLabel?: string;
    ctaUrl?: string;
}) {
    return {
        text: input.title,
        attachments: [{
                color: input.color,
                blocks: [
                    { type: 'header', text: { type: 'plain_text', text: input.title } },
                    { type: 'section', fields: input.fields.slice(0, 6).map((field) => ({ type: 'mrkdwn', text: `*${field.label}*\n${field.value}` })) },
                    ...(input.ctaLabel && input.ctaUrl ? [{ type: 'actions', elements: [{ type: 'button', text: { type: 'plain_text', text: input.ctaLabel }, url: input.ctaUrl }] }] : []),
                ],
            }],
    };
}
export function buildTeamsCard(input: {
    title: string;
    fields: Array<{
        label: string;
        value: string;
    }>;
    ctaLabel?: string;
    ctaUrl?: string;
}) {
    return {
        type: 'message',
        attachments: [{
                contentType: 'application/vnd.microsoft.card.adaptive',
                content: {
                    type: 'AdaptiveCard',
                    version: '1.4',
                    body: [
                        { type: 'TextBlock', text: input.title, weight: 'Bolder' },
                        { type: 'FactSet', facts: input.fields.slice(0, 6).map((field) => ({ title: field.label, value: field.value })) },
                    ],
                    actions: input.ctaLabel && input.ctaUrl ? [{ type: 'Action.OpenUrl', title: input.ctaLabel, url: input.ctaUrl }] : [],
                },
            }],
    };
}
