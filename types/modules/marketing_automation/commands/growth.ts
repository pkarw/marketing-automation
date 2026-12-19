import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingGrowthRecommendation } from "../data/entities.js";
import { actOnSignal, runGrowthScan } from "../lib/growth.js";
import { buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
type SignalSnapshot = {
    id: string;
    tenantId: string;
    organizationId: string;
    status: string;
    snoozedUntil: string | null;
    draftIds: unknown;
    plan: unknown;
};
function signalSnapshot(row: MarketingGrowthRecommendation): SignalSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        status: row.status,
        snoozedUntil: row.snoozedUntil ? row.snoozedUntil.toISOString() : null,
        draftIds: row.draftIds,
        plan: row.plan,
    };
}
const scan: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.growth.scan',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            return runGrowthScan(em, scope, new Date(), ctx.container) as unknown as Record<string, unknown>;
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.growth.scan',
            actionFallback: 'Scan growth signals',
            resourceKind: 'marketing_automation.growth_scan',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotAfter: snapshots.after,
            undo: { after: snapshots.after, compensation: 'growth_scan' },
        });
    },
    async undo({ logEntry }) {
        void logEntry;
    },
    async redo({ input, ctx }) {
        return scan.execute(input, ctx);
    },
};
const actionSchema = z.object({
    id: z.string().uuid(),
    action: z.enum(['snooze', 'dismiss', 'create_drafts']),
});
const applyAction: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.growth.apply_signal_action',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingGrowthRecommendation, { id, ...scope }, undefined, scope);
        return { before: row ? signalSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = actionSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = await actOnSignal(em, scope, parsed.data.id, parsed.data.action, new Date());
            if (!row)
                throw new CrudHttpError(404, { error: 'Not found' });
            return row as unknown as Record<string, unknown>;
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : String(result.id ?? '');
        const row = await findOneWithDecryption(commandEm(ctx), MarketingGrowthRecommendation, { id, ...scope }, undefined, scope);
        return row ? signalSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as SignalSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.growth.apply_signal_action',
            actionFallback: 'Act on growth signal',
            resourceKind: 'marketing_automation.growth_signal',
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
            before?: SignalSnapshot;
        }>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingGrowthRecommendation, { id: before.id, tenantId: before.tenantId, organizationId: before.organizationId }, undefined, { tenantId: before.tenantId, organizationId: before.organizationId });
            if (!row)
                return;
            row.status = before.status as MarketingGrowthRecommendation['status'];
            row.snoozedUntil = before.snoozedUntil ? new Date(before.snoozedUntil) : null;
            row.draftIds = before.draftIds as MarketingGrowthRecommendation['draftIds'];
            row.plan = before.plan as MarketingGrowthRecommendation['plan'];
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return applyAction.execute(input, ctx);
    },
};
registerCommand(scan);
registerCommand(applyAction);
