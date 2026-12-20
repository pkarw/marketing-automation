import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaign, MarketingJourneyVersion, MarketingMigrationRun, MarketingSenderPool } from "../data/entities.js";
import { executeMigrationRun, loadMigrationRun, persistDryRun, rollbackMigrationRun, type MigrationUploadFile, } from "../lib/migration-studio.js";
import { eraseMigrationApiKey, saveMigrationApiKey, savePoolReputationCredentials } from "../lib/migration-credentials.js";
import { rollbackJourneyVersion, setCanaryPercent, setShadowRun, snapshotJourneyVersion, } from "../lib/journey-versions.js";
import { checkPoolBimi, refreshPoolReputation, resumeSenderPool, upsertSenderPool } from "../lib/sender-pools.js";
import { buildAuditExport, loadComplianceReadiness } from "../lib/compliance-readiness.js";
import type { MigrationProvider } from "../lib/engine/migration-transpiler.js";
import { actorUserId, buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
const providerSchema = z.enum(['klaviyo', 'mailchimp', 'brevo', 'hubspot']);
const saveSourceSchema = z.object({
    provider: providerSchema,
    apiKey: z.string().min(8).max(500),
});
const dryRunSchema = z.object({
    provider: providerSchema,
    connectionMode: z.enum(['api', 'upload']).default('upload'),
    files: z.array(z.object({ name: z.string().min(1).max(200), content: z.string().max(2000000) })).max(50).default([]),
    includeContacts: z.boolean().default(true),
    includeLists: z.boolean().default(true),
    includeTemplates: z.boolean().default(true),
    salesChannelId: z.string().uuid().nullable().optional(),
});
const runIdSchema = z.object({ id: z.string().uuid() });
const rollbackMigrationSchema = z.object({
    id: z.string().uuid(),
    reason: z.string().min(3).max(500),
    liftSuppressions: z.boolean().optional(),
    confirmLift: z.string().optional(),
});
const snapshotSchema = z.object({
    campaignId: z.string().uuid(),
    summary: z.string().max(300).optional(),
});
const shadowSchema = z.object({
    campaignId: z.string().uuid(),
    versionId: z.string().uuid().optional(),
    enabled: z.boolean(),
});
const canarySchema = z.object({
    campaignId: z.string().uuid(),
    versionId: z.string().uuid(),
    percent: z.union([z.literal(0), z.literal(5), z.literal(25), z.literal(50), z.literal(100)]),
});
const journeyRollbackSchema = z.object({
    campaignId: z.string().uuid(),
    liveVersionId: z.string().uuid(),
    reason: z.string().min(3).max(500),
});
const poolSchema = z.object({
    id: z.string().uuid().optional(),
    name: z.string().min(1).max(120),
    poolType: z.enum(['transactional', 'marketing']),
    communicationChannelId: z.string().uuid().nullable().optional(),
    fallbackChannelId: z.string().uuid().nullable().optional(),
    salesChannelIds: z.array(z.string().uuid()).max(50).optional(),
    campaignCategories: z.array(z.string().max(80)).max(20).optional(),
    sendingDomain: z.string().max(200).nullable().optional(),
    circuitMode: z.enum(['auto_pause', 'alert_only', 'fallback']).optional(),
    hardBounceThreshold: z.number().min(0).max(1).optional(),
    complaintThreshold: z.number().min(0).max(1).optional(),
    windowMinutes: z.number().int().min(5).max(120).optional(),
    minAttempts: z.number().int().min(20).max(10000).optional(),
});
const resumeSchema = z.object({
    id: z.string().uuid(),
    note: z.string().min(10).max(1000),
    smtpReviewed: z.literal(true),
    campaignReviewed: z.literal(true),
    softResume: z.boolean().default(true),
});
const exportSchema = z.object({
    format: z.enum(['json', 'pdf']).default('json'),
});
function snapshotRun(row: MarketingMigrationRun) {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        status: row.status,
        stopRequested: row.stopRequested,
    };
}
async function ensureVersion(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, campaignId: string, versionId: string | undefined, actor: string) {
    if (versionId) {
        const existing = await findOneWithDecryption(em, MarketingJourneyVersion, { id: versionId, campaignId, ...scope }, undefined, scope);
        if (existing)
            return existing;
    }
    const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: campaignId, ...scope }, undefined, scope);
    if (!campaign)
        invalidMarketingPayload('Campaign not found');
    return snapshotJourneyVersion(em, scope, campaign, actor, 'Snapshot before versioning action');
}
const saveSource: CommandHandler<Record<string, unknown>, {
    connectionRef: string;
}> = {
    id: 'marketing_automation.migrations.save_source',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope, saved: false } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = saveSourceSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const connectionRef = await saveMigrationApiKey(em, scope, parsed.data.provider, parsed.data.apiKey);
            return { connectionRef };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: scope.organizationId, ...scope, connectionRef: result.connectionRef };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.migrations.save_source',
            actionFallback: 'Store migration API key in the integrations vault',
            resourceKind: 'marketing_automation.migration_run',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after, provider: (input as {
                    provider?: string;
                }).provider },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<{
            before?: {
                tenantId: string;
                organizationId: string;
            };
            provider?: string;
        }>(logEntry);
        if (!payload?.before || !payload.provider)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await eraseMigrationApiKey(em, payload.before!, payload.provider!);
        });
    },
    async redo({ input, ctx }) {
        return saveSource.execute(input, ctx);
    },
};
const dryRun: CommandHandler<Record<string, unknown>, {
    id: string;
    summary: unknown;
}> = {
    id: 'marketing_automation.migrations.dry_run',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = dryRunSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const { run, summary } = await persistDryRun(em, scope, {
                provider: parsed.data.provider as MigrationProvider,
                connectionMode: parsed.data.connectionMode,
                files: parsed.data.files as MigrationUploadFile[],
                includeContacts: parsed.data.includeContacts,
                includeLists: parsed.data.includeLists,
                includeTemplates: parsed.data.includeTemplates,
                salesChannelId: parsed.data.salesChannelId ?? null,
                createdByUserId: actorUserId(ctx),
            });
            return { id: run.id, summary };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: result.id, ...scope, summary: result.summary };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as {
            id?: string;
        } | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.migrations.dry_run',
            actionFallback: 'Run a migration dry-run preview',
            resourceKind: 'marketing_automation.migration_run',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<{
            after?: {
                id?: string;
                tenantId: string;
                organizationId: string;
            };
        }>(logEntry)?.after;
        if (!after?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const run = await loadMigrationRun(em, after, after.id!);
            if (run && run.status === 'dry_run') {
                run.status = 'cancelled';
                await em.flush();
            }
        });
    },
    async redo({ input, ctx }) {
        return dryRun.execute(input, ctx);
    },
};
const executeMigration: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.migrations.execute',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const run = id ? await loadMigrationRun(commandEm(ctx), scope, id) : null;
        return { before: run ? snapshotRun(run) : { id, ...scope, status: 'missing', stopRequested: false } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = runIdSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const run = await loadMigrationRun(em, scope, parsed.data.id);
            if (!run)
                invalidMarketingPayload('Migration run not found');
            const commandBus = ctx.container.resolve<{
                execute: (id: string, input: unknown) => Promise<{
                    result: unknown;
                }>;
            }>('commandBus');
            const updated = await executeMigrationRun(em, scope, run, commandBus);
            return { id: updated.id, status: updated.status };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { ...result, ...scope, stopRequested: false };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after as {
            id?: string;
        } | undefined;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.migrations.execute',
            actionFallback: 'Execute a suppression-first migration',
            resourceKind: 'marketing_automation.migration_run',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: ReturnType<typeof snapshotRun>;
        }>(logEntry)?.before;
        if (!before?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const run = await loadMigrationRun(em, before, before.id);
            if (!run)
                return;
            await rollbackMigrationRun(em, before, run, false);
        });
    },
    async redo({ input, ctx }) {
        return executeMigration.execute(input, ctx);
    },
};
const stopMigration: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.migrations.stop',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const run = id ? await loadMigrationRun(commandEm(ctx), scope, id) : null;
        return { before: run ? snapshotRun(run) : { id, ...scope, status: 'missing', stopRequested: false } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = runIdSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const run = await loadMigrationRun(em, scope, parsed.data.id);
            if (!run)
                invalidMarketingPayload('Migration run not found');
            run.stopRequested = true;
            await em.flush();
            return { id: run.id, status: run.status };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { ...result, ...scope, stopRequested: true };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.migrations.stop',
            actionFallback: 'Stop a migration after the current chunk',
            resourceKind: 'marketing_automation.migration_run',
            resourceId: String((snapshots.after as {
                id?: string;
            } | undefined)?.id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: ReturnType<typeof snapshotRun>;
        }>(logEntry)?.before;
        if (!before?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const run = await loadMigrationRun(em, before, before.id);
            if (!run)
                return;
            run.stopRequested = before.stopRequested;
            run.status = before.status;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return stopMigration.execute(input, ctx);
    },
};
const rollbackMigration: CommandHandler<Record<string, unknown>, {
    removed: number;
    protectedSuppressions: number;
}> = {
    id: 'marketing_automation.migrations.rollback',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const run = id ? await loadMigrationRun(commandEm(ctx), scope, id) : null;
        return { before: run ? snapshotRun(run) : { id, ...scope, status: 'missing', stopRequested: false } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = rollbackMigrationSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        if (parsed.data.liftSuppressions && parsed.data.confirmLift !== 'LIFT SUPPRESSIONS') {
            invalidMarketingPayload('Suppression lift requires typed confirmation');
        }
        return withMarketingCommandWrite(ctx, async (em) => {
            const run = await loadMigrationRun(em, scope, parsed.data.id);
            if (!run)
                invalidMarketingPayload('Migration run not found');
            return rollbackMigrationRun(em, scope, run, parsed.data.liftSuppressions === true);
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: String(raw.id ?? scope.organizationId), ...scope, ...result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.migrations.rollback',
            actionFallback: 'Roll back a migration run',
            resourceKind: 'marketing_automation.migration_run',
            resourceId: String((input as {
                id?: string;
            }).id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: ReturnType<typeof snapshotRun>;
        }>(logEntry)?.before;
        if (!before?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const run = await loadMigrationRun(em, before, before.id);
            if (!run)
                return;
            run.status = before.status;
            run.rolledBackAt = null;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return rollbackMigration.execute(input, ctx);
    },
};
const eraseCredentials: CommandHandler<Record<string, unknown>, {
    erased: boolean;
}> = {
    id: 'marketing_automation.migrations.erase_credentials',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope, provider: raw.provider ?? null } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = z.object({ provider: providerSchema, id: z.string().uuid().optional() }).safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const erased = await eraseMigrationApiKey(em, scope, parsed.data.provider);
            if (parsed.data.id) {
                const run = await loadMigrationRun(em, scope, parsed.data.id);
                if (run) {
                    run.credentialsErasedAt = new Date();
                    run.sourceConnectionRef = null;
                    await em.flush();
                }
            }
            return { erased };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: scope.organizationId, ...scope, erased: result.erased };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.migrations.erase_credentials',
            actionFallback: 'Erase a migration API key from the vault',
            resourceKind: 'marketing_automation.migration_run',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo() {
        // Credential erasure is intentionally irreversible.
    },
    async redo({ input, ctx }) {
        return eraseCredentials.execute(input, ctx);
    },
};
const snapshotVersion: CommandHandler<Record<string, unknown>, {
    id: string;
    versionNumber: number;
}> = {
    id: 'marketing_automation.journeys.snapshot_version',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: String(raw.campaignId ?? scope.organizationId), ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = snapshotSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: parsed.data.campaignId, ...scope }, undefined, scope);
            if (!campaign)
                invalidMarketingPayload('Campaign not found');
            const version = await snapshotJourneyVersion(em, scope, campaign, actorUserId(ctx), parsed.data.summary ?? 'Manual snapshot');
            return { id: version.id, versionNumber: version.versionNumber };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { ...result, ...scope };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.journeys.snapshot',
            actionFallback: 'Snapshot a journey version',
            resourceKind: 'marketing_automation.journey_version',
            resourceId: String((snapshots.after as {
                id?: string;
            } | undefined)?.id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<{
            after?: {
                id?: string;
                tenantId: string;
                organizationId: string;
            };
        }>(logEntry)?.after;
        if (!after?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const version = await findOneWithDecryption(em, MarketingJourneyVersion, { id: after.id, ...after }, undefined, after);
            if (version && version.status === 'draft')
                em.remove(version);
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return snapshotVersion.execute(input, ctx);
    },
};
const shadowRun: CommandHandler<Record<string, unknown>, {
    id: string;
    shadowEnabled: boolean;
}> = {
    id: 'marketing_automation.journeys.shadow_run',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: String(raw.versionId ?? raw.campaignId ?? scope.organizationId), ...scope, enabled: false } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = shadowSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const version = await ensureVersion(em, scope, parsed.data.campaignId, parsed.data.versionId, actorUserId(ctx));
            const updated = await setShadowRun(em, scope, version.id, parsed.data.enabled);
            return { id: updated?.id ?? version.id, shadowEnabled: parsed.data.enabled };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { ...result, ...scope };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.journeys.shadow_run',
            actionFallback: 'Toggle journey shadow-run',
            resourceKind: 'marketing_automation.journey_version',
            resourceId: String((snapshots.after as {
                id?: string;
            } | undefined)?.id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<{
            after?: {
                id?: string;
                tenantId: string;
                organizationId: string;
                shadowEnabled?: boolean;
            };
        }>(logEntry)?.after;
        if (!after?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await setShadowRun(em, after, after.id!, !(after.shadowEnabled === true));
        });
    },
    async redo({ input, ctx }) {
        return shadowRun.execute(input, ctx);
    },
};
const canary: CommandHandler<Record<string, unknown>, {
    id: string;
    canaryPercent: number;
}> = {
    id: 'marketing_automation.journeys.canary',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const versionId = typeof raw.versionId === 'string' ? raw.versionId : '';
        const version = versionId ? await findOneWithDecryption(commandEm(ctx), MarketingJourneyVersion, { id: versionId, ...scope }, undefined, scope) : null;
        return { before: { id: versionId || scope.organizationId, ...scope, canaryPercent: version?.canaryPercent ?? 0, status: version?.status ?? 'draft' } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = canarySchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const version = await setCanaryPercent(em, scope, parsed.data.versionId, parsed.data.percent);
            if (!version)
                invalidMarketingPayload('Journey version not found');
            return { id: version.id, canaryPercent: version.canaryPercent };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { ...result, ...scope };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.journeys.canary',
            actionFallback: 'Change journey canary weight',
            resourceKind: 'marketing_automation.journey_version',
            resourceId: String((snapshots.after as {
                id?: string;
            } | undefined)?.id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                id: string;
                tenantId: string;
                organizationId: string;
                canaryPercent: number;
            };
        }>(logEntry)?.before;
        if (!before?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await setCanaryPercent(em, before, before.id, before.canaryPercent);
        });
    },
    async redo({ input, ctx }) {
        return canary.execute(input, ctx);
    },
};
const journeyRollback: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.journeys.rollback',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: String(raw.liveVersionId ?? scope.organizationId), ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = journeyRollbackSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const version = await rollbackJourneyVersion(em, scope, parsed.data.campaignId, parsed.data.liveVersionId);
            if (!version)
                invalidMarketingPayload('Journey version not found');
            return { id: version.id };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { ...result, ...scope };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.journeys.rollback',
            actionFallback: 'Roll a journey back to the previous live version',
            resourceKind: 'marketing_automation.journey_version',
            resourceId: String((snapshots.after as {
                id?: string;
            } | undefined)?.id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                id: string;
                tenantId: string;
                organizationId: string;
            };
        }>(logEntry)?.before;
        if (!before?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            await setCanaryPercent(em, before, before.id, 100);
        });
    },
    async redo({ input, ctx }) {
        return journeyRollback.execute(input, ctx);
    },
};
const upsertPool: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.deliverability.upsert_pool',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : scope.organizationId;
        const pool = typeof raw.id === 'string' ? await findOneWithDecryption(commandEm(ctx), MarketingSenderPool, { id: raw.id, ...scope }, undefined, scope) : null;
        return { before: { id, ...scope, name: pool?.name ?? null, poolType: pool?.poolType ?? null } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = poolSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const pool = await upsertSenderPool(em, scope, parsed.data);
            return { id: pool.id };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { ...result, ...scope };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.deliverability.upsert_pool',
            actionFallback: 'Save a sender pool',
            resourceKind: 'marketing_automation.sender_pool',
            resourceId: String((snapshots.after as {
                id?: string;
            } | undefined)?.id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                id: string;
                tenantId: string;
                organizationId: string;
                name: string | null;
                poolType: 'transactional' | 'marketing' | null;
            };
        }>(logEntry)?.before;
        const after = readUndoPayload<{
            after?: {
                id: string;
            };
        }>(logEntry)?.after;
        if (!after?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const pool = await findOneWithDecryption(em, MarketingSenderPool, { id: after.id, tenantId: before?.tenantId ?? '', organizationId: before?.organizationId ?? '' }, undefined, { tenantId: before?.tenantId ?? '', organizationId: before?.organizationId ?? '' });
            if (!pool)
                return;
            if (!before?.name)
                em.remove(pool);
            else {
                pool.name = before.name;
                if (before.poolType)
                    pool.poolType = before.poolType;
            }
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return upsertPool.execute(input, ctx);
    },
};
const checkBimi: CommandHandler<Record<string, unknown>, {
    status: string | null;
}> = {
    id: 'marketing_automation.deliverability.check_bimi',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: String(raw.id ?? scope.organizationId), ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = z.object({ id: z.string().uuid(), dnsTxt: z.string().max(500).optional(), svg: z.string().max(20000).optional() }).safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const result = await checkPoolBimi(em, scope, parsed.data.id, parsed.data.dnsTxt, parsed.data.svg);
            if (!result)
                invalidMarketingPayload('Sender pool not found');
            return { status: result.status };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: String(raw.id ?? scope.organizationId), ...scope, status: result.status };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.deliverability.check_bimi',
            actionFallback: 'Validate BIMI and VMC for a sender pool',
            resourceKind: 'marketing_automation.sender_pool',
            resourceId: String((input as {
                id?: string;
            }).id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo() {
        // BIMI status is a diagnostic snapshot; undo leaves the last check in place.
    },
    async redo({ input, ctx }) {
        return checkBimi.execute(input, ctx);
    },
};
const refreshReputation: CommandHandler<Record<string, unknown>, {
    syncedAt: string | null;
}> = {
    id: 'marketing_automation.deliverability.refresh_reputation',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: String(raw.id ?? scope.organizationId), ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = runIdSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const result = await refreshPoolReputation(em, scope, parsed.data.id);
            if (!result)
                invalidMarketingPayload('Sender pool not found');
            return { syncedAt: result.syncedAt };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: String(raw.id ?? scope.organizationId), ...scope, syncedAt: result.syncedAt };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.deliverability.refresh_reputation',
            actionFallback: 'Refresh cached Postmaster and SNDS reputation',
            resourceKind: 'marketing_automation.sender_pool',
            resourceId: String((input as {
                id?: string;
            }).id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo() { },
    async redo({ input, ctx }) {
        return refreshReputation.execute(input, ctx);
    },
};
const saveReputationCredentials: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.deliverability.save_reputation_credentials',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: String(raw.id ?? scope.organizationId), ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = z.object({
            id: z.string().uuid(),
            postmasterToken: z.string().min(8).max(2000).optional(),
            sndsKey: z.string().min(8).max(2000).optional(),
        }).safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const refs = await savePoolReputationCredentials(em, scope, parsed.data.id, parsed.data);
            const pool = await findOneWithDecryption(em, MarketingSenderPool, { id: parsed.data.id, ...scope }, undefined, scope);
            if (!pool)
                invalidMarketingPayload('Sender pool not found');
            if (refs.postmasterCredentialRef)
                pool.postmasterCredentialRef = refs.postmasterCredentialRef;
            if (refs.sndsCredentialRef)
                pool.sndsCredentialRef = refs.sndsCredentialRef;
            await em.flush();
            return { id: pool.id };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { ...result, ...scope };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.deliverability.save_reputation_credentials',
            actionFallback: 'Store Postmaster or SNDS credentials in the integrations vault',
            resourceKind: 'marketing_automation.sender_pool',
            resourceId: String((input as {
                id?: string;
            }).id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo() { },
    async redo({ input, ctx }) {
        return saveReputationCredentials.execute(input, ctx);
    },
};
const resumePool: CommandHandler<Record<string, unknown>, {
    id: string;
    circuitStatus: string;
}> = {
    id: 'marketing_automation.deliverability.resume_pool',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const pool = id ? await findOneWithDecryption(commandEm(ctx), MarketingSenderPool, { id, ...scope }, undefined, scope) : null;
        return { before: { id: id || scope.organizationId, ...scope, circuitStatus: pool?.circuitStatus ?? 'ok' } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = resumeSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const pool = await resumeSenderPool(em, scope, parsed.data.id, parsed.data.note, parsed.data.softResume, actorUserId(ctx));
            if (!pool)
                invalidMarketingPayload('Sender pool not found');
            return { id: pool.id, circuitStatus: pool.circuitStatus };
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { ...result, ...scope };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.deliverability.resume_pool',
            actionFallback: 'Resume a sender pool after circuit-breaker review',
            resourceKind: 'marketing_automation.sender_pool',
            resourceId: String((input as {
                id?: string;
            }).id ?? scope.organizationId),
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: {
                id: string;
                tenantId: string;
                organizationId: string;
                circuitStatus: string;
            };
        }>(logEntry)?.before;
        if (!before?.id)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const pool = await findOneWithDecryption(em, MarketingSenderPool, { ...before }, undefined, before);
            if (!pool)
                return;
            pool.circuitStatus = before.circuitStatus;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return resumePool.execute(input, ctx);
    },
};
const exportCompliance: CommandHandler<Record<string, unknown>, {
    sha256: string;
    filename: string;
    contentType: string;
    body: string;
}> = {
    id: 'marketing_automation.compliance.export',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: { id: scope.organizationId, ...scope } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = exportSchema.safeParse(raw ?? {});
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const report = await loadComplianceReadiness(em, ctx.container, scope);
            return buildAuditExport(report, parsed.data.format);
        });
    },
    async captureAfter(_raw, result, ctx) {
        const scope = requireMarketingScope(ctx, _raw);
        return { id: scope.organizationId, ...scope, sha256: result.sha256 };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.compliance.export',
            actionFallback: 'Export a compliance readiness report',
            resourceKind: 'marketing_automation.compliance',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo() {
        // Export is an audit artefact; undo does not delete the downloaded file.
    },
    async redo({ input, ctx }) {
        return exportCompliance.execute(input, ctx);
    },
};
registerCommand(saveSource);
registerCommand(dryRun);
registerCommand(executeMigration);
registerCommand(stopMigration);
registerCommand(rollbackMigration);
registerCommand(eraseCredentials);
registerCommand(snapshotVersion);
registerCommand(shadowRun);
registerCommand(canary);
registerCommand(journeyRollback);
registerCommand(upsertPool);
registerCommand(checkBimi);
registerCommand(refreshReputation);
registerCommand(saveReputationCredentials);
registerCommand(resumePool);
registerCommand(exportCompliance);
