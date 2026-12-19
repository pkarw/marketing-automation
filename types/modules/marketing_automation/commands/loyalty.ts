import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingLoyaltyAccount, MarketingLoyaltyConfig, MarketingLoyaltyTier } from "../data/entities.js";
import { adjustPoints, loadLoyaltyBundle, loadOrCreateLoyaltyConfig } from "../lib/loyalty.js";
import { actorUserId, buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type ConfigSnapshot = MarketingSnapshot & {
    status: string;
    currencyNames: Record<string, string>;
    earnRules: Array<Record<string, unknown>>;
    expiryMonths: number | null;
    gracePeriodDays: number;
    protectManualTiers: boolean;
    qualification: string;
    referralConfig: Record<string, unknown>;
};
type TierSnapshot = MarketingSnapshot & {
    configId: string;
    key: string;
    name: string;
    threshold: string;
    pointsMultiplier: string;
    customerGroupId: string | null;
};
type AccountSnapshot = MarketingSnapshot & {
    subjectEntityId: string;
    availablePoints: number;
    pendingPoints: number;
    lifetimePoints: number;
};
function configSnapshot(row: MarketingLoyaltyConfig): ConfigSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        status: row.status,
        currencyNames: row.currencyNames,
        earnRules: row.earnRules,
        expiryMonths: row.expiryMonths ?? null,
        gracePeriodDays: row.gracePeriodDays,
        protectManualTiers: row.protectManualTiers,
        qualification: row.qualification,
        referralConfig: row.referralConfig,
    };
}
async function restoreConfig(em: EntityManager, snapshot: ConfigSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    const row = await findOneWithDecryption(em, MarketingLoyaltyConfig, { id: snapshot.id, ...scope }, undefined, scope)
        ?? await loadOrCreateLoyaltyConfig(em, scope);
    row.status = snapshot.status as MarketingLoyaltyConfig['status'];
    row.currencyNames = snapshot.currencyNames;
    row.earnRules = snapshot.earnRules;
    row.expiryMonths = snapshot.expiryMonths;
    row.gracePeriodDays = snapshot.gracePeriodDays;
    row.protectManualTiers = snapshot.protectManualTiers;
    row.qualification = snapshot.qualification as MarketingLoyaltyConfig['qualification'];
    row.referralConfig = snapshot.referralConfig;
    await em.flush();
    return row;
}
const patchSchema = z.object({
    status: z.enum(['draft', 'active', 'paused']).optional(),
    currencyNames: z.record(z.string(), z.string()).optional(),
    earnRules: z.array(z.record(z.string(), z.unknown())).optional(),
    expiryMonths: z.number().int().nullable().optional(),
    gracePeriodDays: z.number().int().min(0).max(365).optional(),
    protectManualTiers: z.boolean().optional(),
    qualification: z.enum(['spend', 'points']).optional(),
    referralConfig: z.record(z.string(), z.unknown()).optional(),
});
const updateConfig: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.loyalty.update_config',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const bundle = await loadLoyaltyBundle(commandEm(ctx), scope);
        return { before: configSnapshot(bundle.config) };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = patchSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const bundle = await loadLoyaltyBundle(em, scope);
            Object.assign(bundle.config, parsed.data);
            await em.flush();
            return { id: bundle.config.id, status: bundle.config.status };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return configSnapshot((await loadLoyaltyBundle(commandEm(ctx), scope)).config);
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as ConfigSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.loyalty.update_config',
            actionFallback: 'Update loyalty configuration',
            resourceKind: 'marketing_automation.loyalty_config',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<ConfigSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreConfig(em, before); });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<ConfigSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo loyalty config without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreConfig(em, after); });
        return { id: after.id, status: after.status };
    },
};
const tierSchema = z.object({
    key: z.string().trim().min(1).max(40),
    name: z.string().trim().min(1).max(80),
    threshold: z.number().min(0),
    pointsMultiplier: z.number().min(0.1).max(10).optional(),
    customerGroupId: z.string().uuid().nullable().optional(),
});
const createTier: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.loyalty.create_tier',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = tierSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const config = await loadOrCreateLoyaltyConfig(em, scope);
            const row = em.create(MarketingLoyaltyTier, {
                ...scope,
                configId: config.id,
                key: parsed.data.key,
                name: parsed.data.name,
                threshold: String(parsed.data.threshold),
                pointsMultiplier: String(parsed.data.pointsMultiplier ?? 1),
                customerGroupId: parsed.data.customerGroupId ?? null,
                sortOrder: 10,
            });
            em.persist(row);
            await em.flush();
            return { id: row.id };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingLoyaltyTier, { id: result.id, ...scope }, undefined, scope);
        if (!row)
            return null;
        return {
            id: row.id,
            tenantId: row.tenantId,
            organizationId: row.organizationId,
            configId: row.configId,
            key: row.key,
            name: row.name,
            threshold: row.threshold,
            pointsMultiplier: row.pointsMultiplier,
            customerGroupId: row.customerGroupId ?? null,
        } satisfies TierSnapshot;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as TierSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.loyalty.create_tier',
            actionFallback: 'Create loyalty tier',
            resourceKind: 'marketing_automation.loyalty_tier',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<TierSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingLoyaltyTier, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            em.remove(row);
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<TierSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo loyalty tier without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            const existing = await findOneWithDecryption(em, MarketingLoyaltyTier, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (existing)
                return;
            em.persist(em.create(MarketingLoyaltyTier, {
                id: after.id,
                tenantId: after.tenantId,
                organizationId: after.organizationId,
                configId: after.configId,
                key: after.key,
                name: after.name,
                threshold: after.threshold,
                pointsMultiplier: after.pointsMultiplier,
                customerGroupId: after.customerGroupId,
                sortOrder: 10,
            }));
            await em.flush();
        });
        return { id: after.id };
    },
};
const adjustSchema = z.object({
    subjectEntityId: z.string().uuid(),
    delta: z.number().int(),
    reason: z.string().trim().min(5).max(240),
});
const adjust: CommandHandler<Record<string, unknown>, {
    availablePoints: number;
}> = {
    id: 'marketing_automation.loyalty.adjust_points',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const subjectEntityId = typeof raw.subjectEntityId === 'string' ? raw.subjectEntityId : '';
        const account = await findOneWithDecryption(commandEm(ctx), MarketingLoyaltyAccount, { ...scope, subjectEntityId }, undefined, scope);
        return {
            before: account
                ? {
                    id: account.id,
                    ...scope,
                    subjectEntityId,
                    availablePoints: account.availablePoints,
                    pendingPoints: account.pendingPoints,
                    lifetimePoints: account.lifetimePoints,
                } satisfies AccountSnapshot
                : undefined,
        };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = adjustSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const result = await adjustPoints(em, scope, {
                subjectEntityId: parsed.data.subjectEntityId,
                delta: parsed.data.delta,
                reason: parsed.data.reason,
                actorUserId: actorUserId(ctx),
            });
            if ('error' in result)
                throw new CrudHttpError(400, { error: result.error });
            return { availablePoints: result.account.availablePoints };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const subjectEntityId = typeof raw.subjectEntityId === 'string' ? raw.subjectEntityId : '';
        const account = await findOneWithDecryption(commandEm(ctx), MarketingLoyaltyAccount, { ...scope, subjectEntityId }, undefined, scope);
        return account
            ? { id: account.id, ...scope, subjectEntityId, availablePoints: result.availablePoints, pendingPoints: account.pendingPoints, lifetimePoints: account.lifetimePoints }
            : null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as AccountSnapshot | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.loyalty.adjust_points',
            actionFallback: 'Adjust loyalty points',
            resourceKind: 'marketing_automation.loyalty_account',
            resourceId: after?.id ?? String(input.subjectEntityId ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after, input },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<{
            before?: AccountSnapshot;
            input?: {
                delta?: number;
                reason?: string;
                subjectEntityId?: string;
            };
        }>(logEntry);
        const before = payload?.before;
        const input = payload?.input;
        if (!input?.subjectEntityId || typeof input.delta !== 'number')
            return;
        const delta = input.delta;
        await withMarketingCommandWrite(ctx, async (em) => {
            const scope = { tenantId: before?.tenantId ?? requireMarketingScope(ctx, input).tenantId, organizationId: before?.organizationId ?? requireMarketingScope(ctx, input).organizationId };
            await adjustPoints(em, scope, {
                subjectEntityId: input.subjectEntityId!,
                delta: -delta,
                reason: `Undo: ${input.reason ?? 'loyalty adjustment'}`,
                actorUserId: actorUserId(ctx),
            });
        });
    },
    async redo({ input, ctx }) {
        return adjust.execute(input, ctx);
    },
};
registerCommand(updateConfig);
registerCommand(createTier);
registerCommand(adjust);
