import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingAdSyncConnection, MarketingAdSyncRule } from "../data/entities.js";
import { activateAdSyncRule, previewAdSyncFunnel, runAdSyncDelta, saveAdSyncRuleDraft, upsertAdSyncConnection, } from "../lib/ad-sync.js";
import { withMarketingXactLock } from "../lib/concurrency.js";
import { buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
function connectionSnapshot(row) {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        platform: row.platform,
        status: row.status,
        accountLabel: row.accountLabel ?? null,
        webhookUrl: row.webhookUrl ?? null,
    };
}
function ruleSnapshot(row) {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        status: row.status,
        platform: row.platform,
        mode: row.mode,
    };
}
async function restoreConnection(em, snapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    await upsertAdSyncConnection(em, scope, {
        platform: snapshot.platform,
        status: snapshot.status,
        accountLabel: snapshot.accountLabel,
        webhookUrl: snapshot.webhookUrl,
    });
}
const connectionSchema = z.object({
    platform: z.enum(['meta', 'google', 'linkedin', 'webhook']),
    action: z.enum(['connect', 'disconnect', 'refresh']),
    accountLabel: z.string().max(120).optional(),
    webhookUrl: z.string().url().refine((value) => value.startsWith('https://'), { message: 'https required' }).optional(),
    webhookSecret: z.string().min(1).max(200).optional(),
});
const upsertConnection = {
    id: 'marketing_automation.ad_sync.upsert_connection',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const platform = raw.platform === 'meta' || raw.platform === 'google' || raw.platform === 'linkedin' || raw.platform === 'webhook' ? raw.platform : null;
        if (!platform)
            return {};
        const row = await findOneWithDecryption(commandEm(ctx), MarketingAdSyncConnection, { ...scope, platform }, undefined, scope);
        return { before: row ? connectionSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = connectionSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        if (parsed.data.platform === 'webhook' && parsed.data.action === 'connect') {
            if (!parsed.data.webhookUrl?.startsWith('https://') || !parsed.data.webhookSecret) {
                throw new CrudHttpError(400, { error: 'Webhook URL must use https:// and a secret is required', code: 'marketing_automation.validation.invalidPayload' });
            }
        }
        return withMarketingCommandWrite(ctx, async (em) => {
            return withMarketingXactLock(em, `ad_sync:connection:${scope.tenantId}:${scope.organizationId}:${parsed.data.platform}`, async (tx) => {
                const status = parsed.data.action === 'disconnect' ? 'disconnected' : 'connected';
                const row = await upsertAdSyncConnection(tx, scope, {
                    platform: parsed.data.platform,
                    status,
                    accountLabel: parsed.data.accountLabel ?? (parsed.data.platform === 'webhook' ? 'Signed webhook' : `${parsed.data.platform} ads`),
                    webhookUrl: parsed.data.webhookUrl ?? null,
                    webhookSecret: parsed.data.webhookSecret ?? null,
                    lastError: null,
                });
                return { platform: row.platform, status: row.status };
            });
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const platform = result.platform === 'meta' || result.platform === 'google' || result.platform === 'linkedin' || result.platform === 'webhook' ? result.platform : null;
        if (!platform)
            return null;
        const row = await findOneWithDecryption(commandEm(ctx), MarketingAdSyncConnection, { ...scope, platform }, undefined, scope);
        return row ? connectionSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.ad_sync.upsert_connection',
            actionFallback: 'Update ad sync connection',
            resourceKind: 'marketing_automation.ad_sync_connection',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload(logEntry);
        await withMarketingCommandWrite(ctx, async (em) => {
            if (payload?.before) {
                await restoreConnection(em, payload.before);
                return;
            }
            const after = payload?.after;
            if (!after)
                return;
            await upsertAdSyncConnection(em, { tenantId: after.tenantId, organizationId: after.organizationId }, {
                platform: after.platform,
                status: 'disconnected',
            });
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo ad sync connection without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreConnection(em, after); });
        return { platform: after.platform, status: after.status };
    },
};
const ruleSchema = z.object({
    segmentId: z.string().uuid(),
    platform: z.enum(['meta', 'google', 'linkedin', 'webhook']),
    mode: z.enum(['include', 'suppress']),
    excludeRecentBuyers: z.boolean().optional(),
    excludeRecentBuyerDays: z.union([z.literal(14), z.literal(30)]).optional(),
    excludeHoldout: z.boolean().optional(),
    excludeDebtors: z.boolean().optional(),
    frequency: z.enum(['6h', 'daily', 'manual']).optional(),
    audienceLabel: z.string().max(120).optional(),
});
const createRule = {
    id: 'marketing_automation.ad_sync.create_rule',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = ruleSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const rule = await saveAdSyncRuleDraft(em, scope, parsed.data);
            const preview = await previewAdSyncFunnel(em, scope, rule.id);
            return { id: rule.id, status: rule.status, funnel: preview?.funnel ?? null };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingAdSyncRule, { id: result.id, ...scope }, undefined, scope);
        return row ? ruleSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.ad_sync.create_rule',
            actionFallback: 'Create ad sync rule',
            resourceKind: 'marketing_automation.ad_sync_rule',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingAdSyncRule, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.status = 'draft';
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo ad sync rule without a snapshot' });
        return { id: after.id, status: after.status, funnel: null };
    },
};
const activateRule = {
    id: 'marketing_automation.ad_sync.activate_rule',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingAdSyncRule, { id: raw.id, ...scope }, undefined, scope);
        return { before: row ? ruleSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const rule = await activateAdSyncRule(em, scope, raw.id);
            if (!rule)
                throw new CrudHttpError(404, { error: 'Not found' });
            return { id: rule.id, status: rule.status };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingAdSyncRule, { id: result.id, ...scope }, undefined, scope);
        return row ? ruleSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.ad_sync.activate_rule',
            actionFallback: 'Activate ad sync rule',
            resourceKind: 'marketing_automation.ad_sync_rule',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingAdSyncRule, { id: before.id, tenantId: before.tenantId, organizationId: before.organizationId }, undefined, { tenantId: before.tenantId, organizationId: before.organizationId });
            if (!row)
                return;
            row.status = before.status;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return activateRule.execute(input, ctx);
    },
};
const runRule = {
    id: 'marketing_automation.ad_sync.run_rule',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingAdSyncRule, { id: raw.id, ...scope }, undefined, scope);
        return { before: row ? ruleSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const result = await runAdSyncDelta(em, scope, raw.id, new Date());
            if (!result)
                throw new CrudHttpError(404, { error: 'Not found' });
            return {
                status: result.run.status,
                added: result.delta.added.length,
                removed: result.delta.removed.length,
                funnel: result.funnel,
            };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: raw.id, ...scope, ...result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.ad_sync.run_rule',
            actionFallback: 'Run ad sync delta',
            resourceKind: 'marketing_automation.ad_sync_rule',
            resourceId: input.id,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after, compensation: 'external_audience_dispatch' },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingAdSyncRule, { id: before.id, tenantId: before.tenantId, organizationId: before.organizationId }, undefined, { tenantId: before.tenantId, organizationId: before.organizationId });
            if (!row)
                return;
            row.status = before.status;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return runRule.execute(input, ctx);
    },
};
registerCommand(upsertConnection);
registerCommand(createRule);
registerCommand(activateRule);
registerCommand(runRule);
