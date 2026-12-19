import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingBanditState } from "../data/entities.js";
import { lockBanditWinner } from "../lib/bandit.js";
import { buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type BanditSnapshot = MarketingSnapshot & {
    campaignId: string;
    stepId: string;
    lockedWinner: string | null;
    weights: Record<string, number>;
    coldStart: boolean;
};
function banditSnapshot(row: MarketingBanditState): BanditSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        campaignId: row.campaignId,
        stepId: row.stepId,
        lockedWinner: row.lockedWinner ?? null,
        weights: row.weights,
        coldStart: row.coldStart,
    };
}
const lockSchema = z.object({
    campaignId: z.string().uuid(),
    stepId: z.string().min(1),
    winner: z.string().min(1),
});
const lockWinner: CommandHandler<Record<string, unknown>, {
    lockedWinner: string | null;
    weights: Record<string, number>;
}> = {
    id: 'marketing_automation.bandit.lock_winner',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const campaignId = typeof raw.campaignId === 'string' ? raw.campaignId : '';
        const stepId = typeof raw.stepId === 'string' ? raw.stepId : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingBanditState, { ...scope, campaignId, stepId }, undefined, scope);
        return { before: row ? banditSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = lockSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const state = await lockBanditWinner(em, scope, parsed.data.campaignId, parsed.data.stepId, parsed.data.winner);
            return { lockedWinner: state.lockedWinner ?? null, weights: state.weights };
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const campaignId = typeof raw.campaignId === 'string' ? raw.campaignId : '';
        const stepId = typeof raw.stepId === 'string' ? raw.stepId : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingBanditState, { ...scope, campaignId, stepId }, undefined, scope);
        return row ? banditSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as BanditSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.bandit.lock_winner',
            actionFallback: 'Lock bandit winner',
            resourceKind: 'marketing_automation.bandit_state',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<BanditSnapshot>>(logEntry);
        await withMarketingCommandWrite(ctx, async (em) => {
            const snapshot = payload?.before ?? payload?.after;
            if (!snapshot)
                return;
            const row = await findOneWithDecryption(em, MarketingBanditState, { id: snapshot.id, tenantId: snapshot.tenantId, organizationId: snapshot.organizationId }, undefined, { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId });
            if (!row)
                return;
            if (payload?.before) {
                row.lockedWinner = payload.before.lockedWinner;
                row.weights = payload.before.weights;
                row.coldStart = payload.before.coldStart;
            }
            else {
                row.lockedWinner = null;
            }
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<BanditSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo bandit lock without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingBanditState, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.lockedWinner = after.lockedWinner;
            row.weights = after.weights;
            row.coldStart = after.coldStart;
            await em.flush();
        });
        return { lockedWinner: after.lockedWinner, weights: after.weights };
    },
};
registerCommand(lockWinner);
