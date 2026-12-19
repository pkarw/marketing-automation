import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { MarketingCampaignRun } from "../data/entities.js";
import { retryDeadRun } from "../lib/runs.js";
import { resumePausedRun } from "../lib/sales-reply-pause.js";
import { applyRuleScore, isScorableSubject } from "../lib/score-rules.js";
import { loadScorePoints } from "../lib/scores.js";
import { buildMarketingLog, commandEm, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
type RunSnapshot = {
    id: string;
    tenantId: string;
    organizationId: string;
    status: string;
    attempts: number;
    resumeAt: string | null;
    nextRetryAt: string | null;
};
function runSnapshot(row: MarketingCampaignRun): RunSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        status: row.status,
        attempts: row.attempts,
        resumeAt: row.resumeAt ? row.resumeAt.toISOString() : null,
        nextRetryAt: row.nextRetryAt ? row.nextRetryAt.toISOString() : null,
    };
}
const retryRun: CommandHandler<{
    campaignId: string;
    runId: string;
}, {
    retried: true;
}> = {
    id: 'marketing_automation.runs.retry',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaignRun, { id: raw.runId, campaignId: raw.campaignId, ...scope }, undefined, scope);
        return { before: row ? runSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const run = await findOneWithDecryption(em, MarketingCampaignRun, { id: raw.runId, campaignId: raw.campaignId, ...scope }, undefined, scope);
            if (!run)
                throw new CrudHttpError(404, { error: 'Not found' });
            const revived = await retryDeadRun(em, scope, raw.runId, new Date());
            if (!revived)
                throw new CrudHttpError(409, { error: 'This run is not dead, so there is nothing to retry', code: 'marketing_automation.runs.notDead' });
            return { retried: true as const };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaignRun, { id: raw.runId, ...scope }, undefined, scope);
        return row ? runSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const before = snapshots.before as RunSnapshot | undefined;
        const after = snapshots.after as RunSnapshot | undefined;
        const snap = after ?? before;
        if (!snap)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.runs.retry',
            actionFallback: 'Retry dead run',
            resourceKind: 'marketing_automation.campaign_run',
            resourceId: snap.id,
            tenantId: snap.tenantId,
            organizationId: snap.organizationId,
            snapshotBefore: before,
            snapshotAfter: after,
            undo: { before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: RunSnapshot;
        }>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const run = await findOneWithDecryption(em, MarketingCampaignRun, { id: before.id, tenantId: before.tenantId, organizationId: before.organizationId }, undefined, { tenantId: before.tenantId, organizationId: before.organizationId });
            if (!run)
                return;
            run.status = before.status as MarketingCampaignRun['status'];
            run.attempts = before.attempts;
            run.resumeAt = before.resumeAt ? new Date(before.resumeAt) : null;
            run.nextRetryAt = before.nextRetryAt ? new Date(before.nextRetryAt) : null;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return retryRun.execute(input, ctx);
    },
};
const resumeRun: CommandHandler<{
    runId: string;
}, {
    ok: true;
    runId: string;
}> = {
    id: 'marketing_automation.runs.resume',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaignRun, { id: raw.runId, ...scope }, undefined, scope);
        return { before: row ? runSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const resumed = await resumePausedRun(em, scope, raw.runId);
            if (!resumed)
                throw new CrudHttpError(409, { error: 'Run is not paused', code: 'marketing_automation.validation.notPaused' });
            return { ok: true as const, runId: raw.runId };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingCampaignRun, { id: raw.runId, ...scope }, undefined, scope);
        return row ? runSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const before = snapshots.before as RunSnapshot | undefined;
        const after = snapshots.after as RunSnapshot | undefined;
        const snap = after ?? before;
        if (!snap)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.runs.resume',
            actionFallback: 'Resume paused run',
            resourceKind: 'marketing_automation.campaign_run',
            resourceId: snap.id,
            tenantId: snap.tenantId,
            organizationId: snap.organizationId,
            snapshotBefore: before,
            snapshotAfter: after,
            undo: { before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<{
            before?: RunSnapshot;
        }>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const run = await findOneWithDecryption(em, MarketingCampaignRun, { id: before.id, tenantId: before.tenantId, organizationId: before.organizationId }, undefined, { tenantId: before.tenantId, organizationId: before.organizationId });
            if (!run)
                return;
            run.status = before.status as MarketingCampaignRun['status'];
            run.resumeAt = before.resumeAt ? new Date(before.resumeAt) : null;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return resumeRun.execute(input, ctx);
    },
};
const rescoreCustomer: CommandHandler<{
    subjectEntityId: string;
}, {
    changed: boolean;
    delta: number;
    points: number;
    matched: unknown;
}> = {
    id: 'marketing_automation.customers.rescore',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const points = await loadScorePoints(commandEm(ctx), raw.subjectEntityId, scope);
        return { before: { subjectEntityId: raw.subjectEntityId, ...scope, points } };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const customer = await findOneWithDecryption(em, CustomerEntity, { id: raw.subjectEntityId, ...scope, kind: 'person', deletedAt: null }, { fields: ['id'] }, scope);
            if (!customer)
                throw new CrudHttpError(404, { error: 'Not found' });
            if (!(await isScorableSubject(em, raw.subjectEntityId, scope))) {
                throw new CrudHttpError(409, { error: 'This customer\'s marketing data was erased, so rules no longer score them', code: 'marketing_automation.errors.subjectErased' });
            }
            const outcome = await applyRuleScore(em, scope, raw.subjectEntityId, new Date());
            const points = await loadScorePoints(em, raw.subjectEntityId, scope);
            return { changed: outcome.applied, delta: outcome.delta, points, matched: outcome.matched };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { subjectEntityId: raw.subjectEntityId, ...scope, points: result.points };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.customers.rescore',
            actionFallback: 'Rescore customer',
            resourceKind: 'marketing_automation.customer_score',
            resourceId: input.subjectEntityId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, after: snapshots.after },
        });
    },
    async undo({ logEntry, ctx, input }) {
        // Rescoring is idempotent against current rules; undo re-applies the rules so the ledger
        // converges on the standing facts rather than inventing a reverse ledger entry.
        await rescoreCustomer.execute(input, ctx);
        void logEntry;
    },
    async redo({ input, ctx }) {
        return rescoreCustomer.execute(input, ctx);
    },
};
registerCommand(retryRun);
registerCommand(resumeRun);
registerCommand(rescoreCustomer);
