import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingAnalyticsUtmConfig, MarketingChannelProviderConfig, MarketingEcosystemConnectorConfig, MarketingEcosystemDelivery, MarketingSdkExtensionOverride, } from "../data/entities.js";
import { isChannelProvider, isEcosystemConnector, isEmailProvider } from "../lib/integrations/catalog.js";
import { disconnectChannelProvider, runDnsCheckForProvider, saveChannelProvider, sendProviderTest, testChannelProvider, } from "../lib/integrations/providers.js";
import { connectEcosystemConnector, disconnectEcosystemConnector, generateInboundToken, retryDelivery, revokeInboundToken, sendEcosystemTest, setConnectorPaused, } from "../lib/integrations/ecosystem.js";
import { disconnectAnalyticsBridge, loadAnalyticsConfig, saveAnalyticsConfig, testAnalyticsBridge } from "../lib/integrations/analytics.js";
import { listRegisteredChannelProviders } from "../lib/sdk/registry.js";
import { withMarketingXactLock } from "../lib/concurrency.js";
import { buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type ProviderSnapshot = MarketingSnapshot & {
    providerKey: string;
    salesChannelId: string | null;
    status: string;
    isDefault: boolean;
    senderConfigJson: Record<string, unknown> | null;
    apiKey: string | null;
    webhookSecret: string | null;
    smtpPassword: string | null;
    keyMask: string | null;
    lastError: string | null;
    lastHealthAt: string | null;
    dnsLastCheckedAt: string | null;
    dnsStatusJson: Record<string, unknown> | null;
};
type ConnectorSnapshot = MarketingSnapshot & {
    connectorType: string;
    status: string;
    paused: boolean;
    webhookUrl: string | null;
    botToken: string | null;
    hmacSecret: string | null;
    inboundToken: string | null;
    inboundTokenHash: string | null;
    secretMask: string | null;
    channelMetaJson: Record<string, unknown> | null;
};
type AnalyticsSnapshot = MarketingSnapshot & {
    salesChannelId: string | null;
    utmEnabled: boolean;
    preserveManualUtm: boolean;
    utmChannelsJson: Record<string, unknown> | null;
    utmTemplateJson: Record<string, unknown> | null;
    ga4Enabled: boolean;
    ga4MeasurementId: string | null;
    ga4ApiSecret: string | null;
    ga4SecretMask: string | null;
    posthogEnabled: boolean;
    posthogApiKey: string | null;
    posthogKeyMask: string | null;
    posthogRegion: string;
    posthogHost: string | null;
    eventsJson: Record<string, unknown> | null;
    ga4Sent24h: number;
    posthogSent24h: number;
    ga4Errors24h: number;
    posthogErrors24h: number;
};
type ExtensionSnapshot = MarketingSnapshot & {
    extensionId: string;
    enabled: boolean;
};
function salesChannelOf(raw: Record<string, unknown>): string | null {
    return typeof raw.salesChannelId === 'string' && raw.salesChannelId.trim() ? raw.salesChannelId.trim() : null;
}
function providerSnapshot(row: MarketingChannelProviderConfig): ProviderSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        providerKey: row.providerKey,
        salesChannelId: row.salesChannelId ?? null,
        status: row.status,
        isDefault: row.isDefault,
        senderConfigJson: row.senderConfigJson ?? null,
        apiKey: row.apiKey ?? null,
        webhookSecret: row.webhookSecret ?? null,
        smtpPassword: row.smtpPassword ?? null,
        keyMask: row.keyMask ?? null,
        lastError: row.lastError ?? null,
        lastHealthAt: row.lastHealthAt?.toISOString() ?? null,
        dnsLastCheckedAt: row.dnsLastCheckedAt?.toISOString() ?? null,
        dnsStatusJson: row.dnsStatusJson ?? null,
    };
}
function connectorSnapshot(row: MarketingEcosystemConnectorConfig): ConnectorSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        connectorType: row.connectorType,
        status: row.status,
        paused: row.paused,
        webhookUrl: row.webhookUrl ?? null,
        botToken: row.botToken ?? null,
        hmacSecret: row.hmacSecret ?? null,
        inboundToken: row.inboundToken ?? null,
        inboundTokenHash: row.inboundTokenHash ?? null,
        secretMask: row.secretMask ?? null,
        channelMetaJson: row.channelMetaJson ?? null,
    };
}
function analyticsSnapshot(row: MarketingAnalyticsUtmConfig): AnalyticsSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        salesChannelId: row.salesChannelId ?? null,
        utmEnabled: row.utmEnabled,
        preserveManualUtm: row.preserveManualUtm,
        utmChannelsJson: row.utmChannelsJson ?? null,
        utmTemplateJson: row.utmTemplateJson ?? null,
        ga4Enabled: row.ga4Enabled,
        ga4MeasurementId: row.ga4MeasurementId ?? null,
        ga4ApiSecret: row.ga4ApiSecret ?? null,
        ga4SecretMask: row.ga4SecretMask ?? null,
        posthogEnabled: row.posthogEnabled,
        posthogApiKey: row.posthogApiKey ?? null,
        posthogKeyMask: row.posthogKeyMask ?? null,
        posthogRegion: row.posthogRegion,
        posthogHost: row.posthogHost ?? null,
        eventsJson: row.eventsJson ?? null,
        ga4Sent24h: row.ga4Sent24h,
        posthogSent24h: row.posthogSent24h,
        ga4Errors24h: row.ga4Errors24h,
        posthogErrors24h: row.posthogErrors24h,
    };
}
async function restoreProvider(em: EntityManager, snapshot: ProviderSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    const row = await findOneWithDecryption(em, MarketingChannelProviderConfig, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row)
        return;
    row.status = snapshot.status as MarketingChannelProviderConfig['status'];
    row.isDefault = snapshot.isDefault;
    row.senderConfigJson = snapshot.senderConfigJson;
    row.apiKey = snapshot.apiKey;
    row.webhookSecret = snapshot.webhookSecret;
    row.smtpPassword = snapshot.smtpPassword;
    row.keyMask = snapshot.keyMask;
    row.lastError = snapshot.lastError;
    row.lastHealthAt = snapshot.lastHealthAt ? new Date(snapshot.lastHealthAt) : null;
    row.dnsLastCheckedAt = snapshot.dnsLastCheckedAt ? new Date(snapshot.dnsLastCheckedAt) : null;
    row.dnsStatusJson = snapshot.dnsStatusJson;
    await em.flush();
}
async function restoreConnector(em: EntityManager, snapshot: ConnectorSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    const row = await findOneWithDecryption(em, MarketingEcosystemConnectorConfig, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row)
        return;
    row.status = snapshot.status as MarketingEcosystemConnectorConfig['status'];
    row.paused = snapshot.paused;
    row.webhookUrl = snapshot.webhookUrl;
    row.botToken = snapshot.botToken;
    row.hmacSecret = snapshot.hmacSecret;
    row.inboundToken = snapshot.inboundToken;
    row.inboundTokenHash = snapshot.inboundTokenHash;
    row.secretMask = snapshot.secretMask;
    row.channelMetaJson = snapshot.channelMetaJson;
    await em.flush();
}
async function restoreAnalytics(em: EntityManager, snapshot: AnalyticsSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    const row = await findOneWithDecryption(em, MarketingAnalyticsUtmConfig, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row)
        return;
    row.utmEnabled = snapshot.utmEnabled;
    row.preserveManualUtm = snapshot.preserveManualUtm;
    row.utmChannelsJson = snapshot.utmChannelsJson;
    row.utmTemplateJson = snapshot.utmTemplateJson;
    row.ga4Enabled = snapshot.ga4Enabled;
    row.ga4MeasurementId = snapshot.ga4MeasurementId;
    row.ga4ApiSecret = snapshot.ga4ApiSecret;
    row.ga4SecretMask = snapshot.ga4SecretMask;
    row.posthogEnabled = snapshot.posthogEnabled;
    row.posthogApiKey = snapshot.posthogApiKey;
    row.posthogKeyMask = snapshot.posthogKeyMask;
    row.posthogRegion = snapshot.posthogRegion as MarketingAnalyticsUtmConfig['posthogRegion'];
    row.posthogHost = snapshot.posthogHost;
    row.eventsJson = snapshot.eventsJson;
    row.ga4Sent24h = snapshot.ga4Sent24h;
    row.posthogSent24h = snapshot.posthogSent24h;
    row.ga4Errors24h = snapshot.ga4Errors24h;
    row.posthogErrors24h = snapshot.posthogErrors24h;
    await em.flush();
}
const saveProviderSchema = z.object({
    providerKey: z.string(),
    senderConfig: z.record(z.string(), z.unknown()).optional(),
    apiKey: z.string().min(1).max(500).optional(),
    webhookSecret: z.string().min(1).max(500).optional(),
    smtpPassword: z.string().min(1).max(500).optional(),
    isDefault: z.boolean().optional(),
    status: z.enum(['disconnected', 'connected', 'error']).optional(),
    action: z.enum(['connect', 'disconnect', 'save']).optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
});
const saveProvider: CommandHandler<Record<string, unknown>, {
    ok?: true;
    provider?: unknown;
}> = {
    id: 'marketing_automation.integrations.save_provider',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const providerKey = typeof raw.providerKey === 'string' ? raw.providerKey : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingChannelProviderConfig, {
            ...scope, providerKey, salesChannelId: salesChannelOf(raw),
        }, undefined, scope);
        return { before: row ? providerSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = saveProviderSchema.safeParse(raw);
        if (!parsed.success || !isChannelProvider(parsed.data.providerKey))
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            return withMarketingXactLock(em, `integrations:provider:${scope.tenantId}:${scope.organizationId}:${parsed.data.providerKey}`, async (tx) => {
                if (parsed.data.action === 'disconnect') {
                    await disconnectChannelProvider(tx, scope, parsed.data.providerKey, parsed.data.salesChannelId ?? null);
                    return { ok: true as const };
                }
                const provider = await saveChannelProvider(tx, scope, {
                    ...parsed.data,
                    salesChannelId: parsed.data.salesChannelId ?? null,
                    status: parsed.data.action === 'connect' ? 'connected' : parsed.data.status,
                });
                return { provider };
            });
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const providerKey = typeof raw.providerKey === 'string' ? raw.providerKey : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingChannelProviderConfig, {
            ...scope, providerKey, salesChannelId: salesChannelOf(raw),
        }, undefined, scope);
        return row ? providerSnapshot(row) : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as ProviderSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.save_provider',
            actionFallback: 'Update channel provider',
            resourceKind: 'marketing_automation.channel_provider',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ProviderSnapshot>>(logEntry);
        await withMarketingCommandWrite(ctx, async (em) => {
            if (payload?.before) {
                await restoreProvider(em, payload.before);
                return;
            }
            const after = payload?.after;
            if (!after)
                return;
            await disconnectChannelProvider(em, { tenantId: after.tenantId, organizationId: after.organizationId }, after.providerKey, after.salesChannelId);
        });
    },
    async redo({ input, ctx }) {
        return saveProvider.execute(input, ctx);
    },
};
const testProviderSchema = z.object({
    providerKey: z.string(),
    mode: z.enum(['health', 'send']).default('health'),
    to: z.string().max(200).optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
});
const testProvider: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.integrations.test_provider',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const providerKey = typeof raw.providerKey === 'string' ? raw.providerKey : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingChannelProviderConfig, {
            ...scope, providerKey, salesChannelId: salesChannelOf(raw),
        }, undefined, scope);
        return { before: row ? providerSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = testProviderSchema.safeParse(raw);
        if (!parsed.success || !isChannelProvider(parsed.data.providerKey))
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            if (parsed.data.mode === 'send') {
                const to = parsed.data.to?.trim();
                if (!to)
                    throw new CrudHttpError(400, { error: 'Recipient required' });
                return sendProviderTest(em, scope, parsed.data.providerKey, to, parsed.data.salesChannelId ?? null);
            }
            return testChannelProvider(em, scope, parsed.data.providerKey, parsed.data.salesChannelId ?? null);
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const providerKey = typeof raw.providerKey === 'string' ? raw.providerKey : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingChannelProviderConfig, {
            ...scope, providerKey, salesChannelId: salesChannelOf(raw),
        }, undefined, scope);
        return row ? providerSnapshot(row) : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as ProviderSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.test_provider',
            actionFallback: 'Test channel provider',
            resourceKind: 'marketing_automation.channel_provider',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<ProviderSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreProvider(em, before); });
    },
    async redo({ input, ctx }) {
        return testProvider.execute(input, ctx);
    },
};
const dnsSchema = z.object({
    domain: z.string().trim().min(3).max(253),
    provider: z.string(),
    salesChannelId: z.string().uuid().nullable().optional(),
});
const checkDns: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.integrations.check_dns',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const provider = typeof raw.provider === 'string' ? raw.provider : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingChannelProviderConfig, {
            ...scope, providerKey: provider, salesChannelId: salesChannelOf(raw),
        }, undefined, scope);
        return { before: row ? providerSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = dnsSchema.safeParse(raw);
        if (!parsed.success || !isEmailProvider(parsed.data.provider))
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            return runDnsCheckForProvider(em, scope, parsed.data.provider, parsed.data.domain, parsed.data.salesChannelId ?? null) as Promise<Record<string, unknown>>;
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const provider = typeof raw.provider === 'string' ? raw.provider : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingChannelProviderConfig, {
            ...scope, providerKey: provider, salesChannelId: salesChannelOf(raw),
        }, undefined, scope);
        return row ? providerSnapshot(row) : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as ProviderSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.check_dns',
            actionFallback: 'Check sending domain DNS',
            resourceKind: 'marketing_automation.channel_provider',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<ProviderSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreProvider(em, before); });
    },
    async redo({ input, ctx }) {
        return checkDns.execute(input, ctx);
    },
};
const connectorSchema = z.object({
    action: z.enum(['connect', 'disconnect', 'pause', 'activate']),
    connectorType: z.string(),
    id: z.string().uuid().optional(),
    webhookUrl: z.string().url().optional(),
    botToken: z.string().max(500).optional(),
    hmacSecret: z.string().max(500).optional(),
    channelName: z.string().max(120).optional(),
    events: z.array(z.string()).max(20).optional(),
    mode: z.string().max(40).optional(),
});
const upsertConnector: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.integrations.upsert_connector',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const connectorType = typeof raw.connectorType === 'string' && isEcosystemConnector(raw.connectorType) ? raw.connectorType : null;
        if (!connectorType)
            return {};
        const row = await findOneWithDecryption(commandEm(ctx), MarketingEcosystemConnectorConfig, { ...scope, connectorType }, undefined, scope);
        return { before: row ? connectorSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = connectorSchema.safeParse(raw);
        if (!parsed.success || !isEcosystemConnector(parsed.data.connectorType))
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            return withMarketingXactLock(em, `integrations:connector:${scope.tenantId}:${scope.organizationId}:${parsed.data.connectorType}`, async (tx) => {
                try {
                    if (parsed.data.action === 'disconnect') {
                        await disconnectEcosystemConnector(tx, scope, parsed.data.connectorType as 'slack' | 'teams' | 'n8n' | 'make' | 'zapier');
                        return { ok: true };
                    }
                    if (parsed.data.action === 'pause' || parsed.data.action === 'activate') {
                        if (!parsed.data.id)
                            throw new CrudHttpError(400, { error: 'Missing connector' });
                        await setConnectorPaused(tx, scope, parsed.data.id, parsed.data.action === 'pause');
                        return { ok: true };
                    }
                    return await connectEcosystemConnector(tx, scope, {
                        connectorType: parsed.data.connectorType as 'slack' | 'teams' | 'n8n' | 'make' | 'zapier',
                        webhookUrl: parsed.data.webhookUrl,
                        botToken: parsed.data.botToken,
                        hmacSecret: parsed.data.hmacSecret,
                        channelName: parsed.data.channelName,
                        events: parsed.data.events,
                        mode: parsed.data.mode,
                    });
                }
                catch (error) {
                    if (error instanceof CrudHttpError)
                        throw error;
                    throw new CrudHttpError(400, { error: error instanceof Error ? error.message : 'connect_failed' });
                }
            });
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const connectorType = typeof raw.connectorType === 'string' && isEcosystemConnector(raw.connectorType) ? raw.connectorType : null;
        if (!connectorType)
            return null;
        const row = await findOneWithDecryption(commandEm(ctx), MarketingEcosystemConnectorConfig, { ...scope, connectorType }, undefined, scope);
        return row ? connectorSnapshot(row) : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as ConnectorSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.upsert_connector',
            actionFallback: 'Update ecosystem connector',
            resourceKind: 'marketing_automation.ecosystem_connector',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ConnectorSnapshot>>(logEntry);
        await withMarketingCommandWrite(ctx, async (em) => {
            if (payload?.before) {
                await restoreConnector(em, payload.before);
                return;
            }
            const after = payload?.after;
            if (!after || !isEcosystemConnector(after.connectorType))
                return;
            await disconnectEcosystemConnector(em, { tenantId: after.tenantId, organizationId: after.organizationId }, after.connectorType);
        });
    },
    async redo({ input, ctx }) {
        return upsertConnector.execute(input, ctx);
    },
};
const testConnector: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.integrations.test_connector',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = id ? await findOneWithDecryption(commandEm(ctx), MarketingEcosystemConnectorConfig, { ...scope, id }, undefined, scope) : null;
        return { before: row ? connectorSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        if (!id)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            try {
                return await sendEcosystemTest(em, scope, id);
            }
            catch (error) {
                throw new CrudHttpError(400, { error: error instanceof Error ? error.message : 'test_failed' });
            }
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = id ? await findOneWithDecryption(commandEm(ctx), MarketingEcosystemConnectorConfig, { ...scope, id }, undefined, scope) : null;
        return row ? connectorSnapshot(row) : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as ConnectorSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.test_connector',
            actionFallback: 'Send ecosystem connector test',
            resourceKind: 'marketing_automation.ecosystem_connector',
            resourceId: after?.id ?? (typeof input.id === 'string' ? input.id : scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<ConnectorSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreConnector(em, before); });
    },
    async redo({ input, ctx }) {
        return testConnector.execute(input, ctx);
    },
};
const retryDeliveryCommand: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.integrations.retry_delivery',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = id ? await findOneWithDecryption(commandEm(ctx), MarketingEcosystemDelivery, { ...scope, id }, undefined, scope) : null;
        return {
            before: row ? {
                id: row.id,
                tenantId: row.tenantId,
                organizationId: row.organizationId,
                attempts: row.attempts,
            } : undefined,
        };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        if (!id)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            try {
                return await retryDelivery(em, scope, id);
            }
            catch (error) {
                throw new CrudHttpError(400, { error: error instanceof Error ? error.message : 'retry_failed' });
            }
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = id ? await findOneWithDecryption(commandEm(ctx), MarketingEcosystemDelivery, { ...scope, id }, undefined, scope) : null;
        return row ? { id: row.id, tenantId: row.tenantId, organizationId: row.organizationId, attempts: row.attempts } : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as MarketingSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.retry_delivery',
            actionFallback: 'Retry ecosystem delivery',
            resourceKind: 'marketing_automation.ecosystem_delivery',
            resourceId: after?.id ?? (typeof input.id === 'string' ? input.id : scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                id: string;
                tenantId: string;
                organizationId: string;
                attempts: number;
            };
        }>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingEcosystemDelivery, { id: before.id, tenantId: before.tenantId, organizationId: before.organizationId }, undefined, { tenantId: before.tenantId, organizationId: before.organizationId });
            if (!row)
                return;
            row.attempts = before.attempts;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return retryDeliveryCommand.execute(input, ctx);
    },
};
const inboundTokenSchema = z.object({
    connectorType: z.enum(['n8n', 'make', 'zapier']),
    action: z.enum(['generate', 'revoke']).default('generate'),
});
const inboundToken: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.integrations.inbound_token',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const connectorType = raw.connectorType === 'n8n' || raw.connectorType === 'make' || raw.connectorType === 'zapier' ? raw.connectorType : null;
        if (!connectorType)
            return {};
        const row = await findOneWithDecryption(commandEm(ctx), MarketingEcosystemConnectorConfig, { ...scope, connectorType }, undefined, scope);
        return { before: row ? connectorSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = inboundTokenSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            if (parsed.data.action === 'revoke') {
                await revokeInboundToken(em, scope, parsed.data.connectorType);
                return { ok: true, inboundConfigured: false };
            }
            const generated = await generateInboundToken(em, scope, parsed.data.connectorType);
            return {
                url: '/api/marketing_automation/connectors/inbound',
                tokenOnce: generated.token,
                mask: generated.mask,
                header: 'X-Inbound-Token',
            };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const connectorType = raw.connectorType === 'n8n' || raw.connectorType === 'make' || raw.connectorType === 'zapier' ? raw.connectorType : null;
        if (!connectorType)
            return null;
        const row = await findOneWithDecryption(commandEm(ctx), MarketingEcosystemConnectorConfig, { ...scope, connectorType }, undefined, scope);
        return row ? connectorSnapshot(row) : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as ConnectorSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.inbound_token',
            actionFallback: 'Rotate signed inbound token',
            resourceKind: 'marketing_automation.ecosystem_connector',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ConnectorSnapshot>>(logEntry);
        await withMarketingCommandWrite(ctx, async (em) => {
            if (payload?.before) {
                await restoreConnector(em, payload.before);
                return;
            }
            const after = payload?.after;
            if (!after || (after.connectorType !== 'n8n' && after.connectorType !== 'make' && after.connectorType !== 'zapier'))
                return;
            await revokeInboundToken(em, { tenantId: after.tenantId, organizationId: after.organizationId }, after.connectorType);
        });
    },
    async redo({ input, ctx }) {
        return inboundToken.execute(input, ctx);
    },
};
const analyticsSchema = z.object({
    utmEnabled: z.boolean().optional(),
    preserveManualUtm: z.boolean().optional(),
    channels: z.record(z.string(), z.boolean()).optional(),
    template: z.object({
        source: z.string().max(80),
        medium: z.string().max(80),
        campaign: z.string().max(120),
        content: z.string().max(80).optional(),
        term: z.string().max(80).optional(),
    }).optional(),
    ga4Enabled: z.boolean().optional(),
    ga4MeasurementId: z.string().max(40).optional(),
    ga4ApiSecret: z.string().max(200).optional(),
    posthogEnabled: z.boolean().optional(),
    posthogApiKey: z.string().max(200).optional(),
    posthogRegion: z.enum(['eu', 'us', 'self']).optional(),
    posthogHost: z.string().max(300).optional(),
    events: z.record(z.string(), z.boolean()).optional(),
    disconnect: z.enum(['ga4', 'posthog']).optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
});
const saveAnalytics: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.integrations.save_analytics',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingAnalyticsUtmConfig, { ...scope, salesChannelId: salesChannelOf(raw) }, undefined, scope);
        return { before: row ? analyticsSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = analyticsSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            return withMarketingXactLock(em, `integrations:analytics:${scope.tenantId}:${scope.organizationId}`, async (tx) => {
                const salesChannelId = parsed.data.salesChannelId ?? null;
                if (parsed.data.disconnect) {
                    await disconnectAnalyticsBridge(tx, scope, parsed.data.disconnect, salesChannelId);
                    return loadAnalyticsConfig(tx, scope, salesChannelId);
                }
                return saveAnalyticsConfig(tx, scope, { ...parsed.data, salesChannelId });
            });
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingAnalyticsUtmConfig, { ...scope, salesChannelId: salesChannelOf(raw) }, undefined, scope);
        return row ? analyticsSnapshot(row) : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as AnalyticsSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.save_analytics',
            actionFallback: 'Update analytics and UTM settings',
            resourceKind: 'marketing_automation.analytics_utm',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<AnalyticsSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreAnalytics(em, before); });
    },
    async redo({ input, ctx }) {
        return saveAnalytics.execute(input, ctx);
    },
};
const testAnalytics: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.integrations.test_analytics',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingAnalyticsUtmConfig, { ...scope, salesChannelId: salesChannelOf(raw) }, undefined, scope);
        return { before: row ? analyticsSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const bridge = raw.bridge === 'ga4' || raw.bridge === 'posthog' ? raw.bridge : null;
        if (!bridge)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => testAnalyticsBridge(em, scope, bridge, salesChannelOf(raw)));
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingAnalyticsUtmConfig, { ...scope, salesChannelId: salesChannelOf(raw) }, undefined, scope);
        return row ? analyticsSnapshot(row) : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as AnalyticsSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.test_analytics',
            actionFallback: 'Test analytics bridge',
            resourceKind: 'marketing_automation.analytics_utm',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<AnalyticsSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreAnalytics(em, before); });
    },
    async redo({ input, ctx }) {
        return testAnalytics.execute(input, ctx);
    },
};
const patchExtensionSchema = z.object({
    extensionId: z.string().min(1).max(120),
    enabled: z.boolean(),
});
const patchExtension: CommandHandler<Record<string, unknown>, {
    ok: true;
}> = {
    id: 'marketing_automation.integrations.patch_extension',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const extensionId = typeof raw.extensionId === 'string' ? raw.extensionId : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingSdkExtensionOverride, { ...scope, extensionId }, undefined, scope);
        return { before: row ? { id: row.id, tenantId: row.tenantId, organizationId: row.organizationId, extensionId: row.extensionId, enabled: row.enabled } : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = patchExtensionSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            let row = await findOneWithDecryption(em, MarketingSdkExtensionOverride, { ...scope, extensionId: parsed.data.extensionId }, undefined, scope);
            if (!row) {
                row = em.create(MarketingSdkExtensionOverride, { ...scope, extensionId: parsed.data.extensionId, enabled: parsed.data.enabled });
                em.persist(row);
            }
            else {
                row.enabled = parsed.data.enabled;
            }
            await em.flush();
            return { ok: true as const };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const extensionId = typeof raw.extensionId === 'string' ? raw.extensionId : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingSdkExtensionOverride, { ...scope, extensionId }, undefined, scope);
        return row ? { id: row.id, tenantId: row.tenantId, organizationId: row.organizationId, extensionId: row.extensionId, enabled: row.enabled } : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as ExtensionSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.patch_extension',
            actionFallback: 'Toggle SDK extension',
            resourceKind: 'marketing_automation.sdk_extension',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<ExtensionSnapshot>>(logEntry);
        await withMarketingCommandWrite(ctx, async (em) => {
            if (payload?.before) {
                const row = await findOneWithDecryption(em, MarketingSdkExtensionOverride, { id: payload.before.id, tenantId: payload.before.tenantId, organizationId: payload.before.organizationId }, undefined, { tenantId: payload.before.tenantId, organizationId: payload.before.organizationId });
                if (!row)
                    return;
                row.enabled = payload.before.enabled;
                await em.flush();
                return;
            }
            const after = payload?.after;
            if (!after)
                return;
            const row = await findOneWithDecryption(em, MarketingSdkExtensionOverride, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.enabled = true;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return patchExtension.execute(input, ctx);
    },
};
const healthExtension: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.integrations.health_extension',
    atomicReplay: true,
    async execute(raw, ctx) {
        requireMarketingScope(ctx, raw);
        const extensionId = typeof raw.extensionId === 'string' ? raw.extensionId : '';
        if (!extensionId)
            invalidMarketingPayload();
        const channel = listRegisteredChannelProviders().find((item) => item.key === extensionId);
        if (!channel)
            return { ok: true, detail: 'dry_run' };
        const started = Date.now();
        const result = await channel.healthCheck();
        return { ...result, durationMs: Date.now() - started };
    },
    async buildLog({ input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.integrations.health_extension',
            actionFallback: 'Run SDK extension health check',
            resourceKind: 'marketing_automation.sdk_extension',
            resourceId: typeof input.extensionId === 'string' ? input.extensionId : scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            undo: { extensionId: input.extensionId },
        });
    },
    async undo() {
        // Health checks do not persist module state.
    },
    async redo({ input, ctx }) {
        return healthExtension.execute(input, ctx);
    },
};
registerCommand(saveProvider);
registerCommand(testProvider);
registerCommand(checkDns);
registerCommand(upsertConnector);
registerCommand(testConnector);
registerCommand(retryDeliveryCommand);
registerCommand(inboundToken);
registerCommand(saveAnalytics);
registerCommand(testAnalytics);
registerCommand(patchExtension);
registerCommand(healthExtension);
