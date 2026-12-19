import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingDomainWarmupPlan, MarketingEmailSuppression, MarketingSunsetPolicy, } from "../data/entities.js";
import { activateWarmupPlan, createWarmupDraft, pauseWarmupPlan, resumeWarmupPlan } from "../lib/warmup.js";
import { loadSunsetPolicy, saveSunsetPolicy } from "../lib/sunset.js";
import { withMarketingXactLock } from "../lib/concurrency.js";
import { buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type SuppressionSnapshot = MarketingSnapshot & {
    emailHash: string;
    reason: string;
    source: string;
};
type SunsetSnapshot = MarketingSnapshot & Record<string, unknown>;
type WarmupSnapshot = MarketingSnapshot & {
    communicationChannelId: string;
    channelLabel: string;
    status: string;
    dayIndex: number;
    pausedAt: string | null;
    brakeReason: string | null;
};
function suppressionSnapshot(row: MarketingEmailSuppression): SuppressionSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        emailHash: row.emailHash,
        reason: row.reason,
        source: row.source,
    };
}
function warmupSnapshot(row: MarketingDomainWarmupPlan): WarmupSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        communicationChannelId: row.communicationChannelId,
        channelLabel: row.channelLabel,
        status: row.status,
        dayIndex: row.dayIndex,
        pausedAt: row.pausedAt ? row.pausedAt.toISOString() : null,
        brakeReason: row.brakeReason ?? null,
    };
}
function sunsetSnapshot(row: MarketingSunsetPolicy): SunsetSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        enabled: row.enabled,
        inactiveDays: row.inactiveDays,
        minCampaigns: row.minCampaigns,
        ignoreAppleMpp: row.ignoreAppleMpp,
        excludeRecentBuyersDays: row.excludeRecentBuyersDays,
        excludeVip: row.excludeVip,
        excludeOpenDeal: row.excludeOpenDeal,
        winbackCampaignId: row.winbackCampaignId ?? null,
        winbackDays: row.winbackDays,
        afterWinback: row.afterWinback,
    };
}
async function restoreWarmup(em: EntityManager, snapshot: WarmupSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    let row = await findOneWithDecryption(em, MarketingDomainWarmupPlan, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingDomainWarmupPlan, {
            id: snapshot.id,
            ...scope,
            communicationChannelId: snapshot.communicationChannelId,
            channelLabel: snapshot.channelLabel,
        });
        em.persist(row);
    }
    row.status = snapshot.status as MarketingDomainWarmupPlan['status'];
    row.dayIndex = snapshot.dayIndex;
    row.pausedAt = snapshot.pausedAt ? new Date(snapshot.pausedAt) : null;
    row.brakeReason = snapshot.brakeReason;
    await em.flush();
    return row;
}
const deleteSuppression: CommandHandler<{
    id: string;
}, {
    ok: true;
}> = {
    id: 'marketing_automation.deliverability.delete_suppression',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingEmailSuppression, { id: raw.id, ...scope }, undefined, scope);
        return { before: row ? suppressionSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        if (!/^[0-9a-f-]{36}$/i.test(raw.id ?? ''))
            invalidMarketingPayload('Invalid id');
        return withMarketingCommandWrite(ctx, async (em) => {
            return withMarketingXactLock(em, `consent:suppression:${scope.tenantId}:${scope.organizationId}:${raw.id}`, async (tx) => {
                const row = await findOneWithDecryption(tx, MarketingEmailSuppression, { id: raw.id, ...scope }, undefined, scope);
                if (!row)
                    throw new CrudHttpError(404, { error: 'Not found' });
                tx.remove(row);
                await tx.flush();
                return { ok: true as const };
            });
        });
    },
    async captureAfter() {
        return null;
    },
    async buildLog({ snapshots, input, ctx }) {
        const before = snapshots.before as SuppressionSnapshot | undefined;
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.deliverability.delete_suppression',
            actionFallback: 'Lift email suppression',
            resourceKind: 'marketing_automation.email_suppression',
            resourceId: before?.id ?? input.id,
            tenantId: before?.tenantId ?? scope.tenantId,
            organizationId: before?.organizationId ?? scope.organizationId,
            snapshotBefore: before,
            undo: { before },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: SuppressionSnapshot;
        }>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const existing = await findOneWithDecryption(em, MarketingEmailSuppression, { id: before.id, tenantId: before.tenantId, organizationId: before.organizationId }, undefined, { tenantId: before.tenantId, organizationId: before.organizationId });
            if (existing)
                return;
            em.persist(em.create(MarketingEmailSuppression, {
                id: before.id,
                tenantId: before.tenantId,
                organizationId: before.organizationId,
                emailHash: before.emailHash,
                reason: before.reason as MarketingEmailSuppression['reason'],
                source: before.source,
            }));
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return deleteSuppression.execute(input, ctx);
    },
};
const sunsetSchema = z.object({
    enabled: z.boolean().optional(),
    inactiveDays: z.number().int().min(30).max(365).optional(),
    minCampaigns: z.number().int().min(1).max(50).optional(),
    ignoreAppleMpp: z.boolean().optional(),
    excludeRecentBuyersDays: z.number().int().min(0).max(730).optional(),
    excludeVip: z.boolean().optional(),
    excludeOpenDeal: z.boolean().optional(),
    winbackCampaignId: z.string().uuid().nullable().optional(),
    winbackDays: z.number().int().min(1).max(90).optional(),
    afterWinback: z.enum(['suppress', 'keep']).optional(),
});
const updateSunset: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.deliverability.update_sunset',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await loadSunsetPolicy(commandEm(ctx), scope);
        return { before: sunsetSnapshot(row) };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = sunsetSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = await saveSunsetPolicy(em, scope, parsed.data);
            return { id: row.id };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return sunsetSnapshot(await loadSunsetPolicy(commandEm(ctx), scope));
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as SunsetSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.deliverability.update_sunset',
            actionFallback: 'Update sunset policy',
            resourceKind: 'marketing_automation.sunset_policy',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: SunsetSnapshot;
        }>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await saveSunsetPolicy(em, { tenantId: before.tenantId, organizationId: before.organizationId }, before as never);
        });
    },
    async redo({ input, ctx }) {
        return updateSunset.execute(input, ctx);
    },
};
const createWarmupSchema = z.object({
    communicationChannelId: z.string().uuid(),
    channelLabel: z.string().optional(),
    startPerDay: z.number().int().positive().optional(),
    targetPerDay: z.number().int().positive().optional(),
    profile: z.enum(['conservative', 'standard', 'custom']).optional(),
    customRate: z.number().positive().optional(),
    bounceBrake: z.number().positive().optional(),
    spamBrake: z.number().positive().optional(),
    prioritizeEngaged: z.boolean().optional(),
});
const createWarmup: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.deliverability.create_warmup',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = createWarmupSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const plan = await createWarmupDraft(em, scope, {
                ...parsed.data,
                channelLabel: parsed.data.channelLabel ?? parsed.data.communicationChannelId,
            });
            return { id: plan.id, status: plan.status };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingDomainWarmupPlan, { id: result.id, ...scope }, undefined, scope);
        return row ? warmupSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as WarmupSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.deliverability.create_warmup',
            actionFallback: 'Create warmup plan',
            resourceKind: 'marketing_automation.warmup_plan',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<WarmupSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingDomainWarmupPlan, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            em.remove(row);
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<WarmupSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo warmup create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreWarmup(em, after); });
        return { id: after.id, status: after.status };
    },
};
const stepWarmupSchema = z.object({
    id: z.string().min(1),
    action: z.enum(['activate', 'pause', 'resume', 'step_down']),
});
const stepWarmup: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
    dayIndex: number;
}> = {
    id: 'marketing_automation.deliverability.step_warmup',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingDomainWarmupPlan, { id, ...scope }, undefined, scope);
        return { before: row ? warmupSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = stepWarmupSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            return withMarketingXactLock(em, `warmup:${parsed.data.id}`, async (tx) => {
                const plan = parsed.data.action === 'activate'
                    ? await activateWarmupPlan(tx, scope, parsed.data.id)
                    : parsed.data.action === 'pause'
                        ? await pauseWarmupPlan(tx, scope, parsed.data.id)
                        : await resumeWarmupPlan(tx, scope, parsed.data.id, parsed.data.action === 'step_down' ? 'step_down' : 'same');
                if (!plan)
                    throw new CrudHttpError(404, { error: 'Not found' });
                return { id: plan.id, status: plan.status, dayIndex: plan.dayIndex };
            });
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingDomainWarmupPlan, { id: result.id, ...scope }, undefined, scope);
        return row ? warmupSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as WarmupSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.deliverability.step_warmup',
            actionFallback: 'Update warmup plan',
            resourceKind: 'marketing_automation.warmup_plan',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<WarmupSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreWarmup(em, before); });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<WarmupSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo warmup step without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreWarmup(em, after); });
        return { id: after.id, status: after.status, dayIndex: after.dayIndex };
    },
};
registerCommand(deleteSuppression);
registerCommand(updateSunset);
registerCommand(createWarmup);
registerCommand(stepWarmup);
