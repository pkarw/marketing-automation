import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { processBackInStockWatches } from "../lib/back-in-stock.js";
import { buildMarketingLog, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
const sendBatch: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.demand.send_batch',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            return processBackInStockWatches(em, scope, new Date(), { container: ctx.container }) as unknown as Record<string, unknown>;
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { id: scope.organizationId, ...scope, result };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.demand.send_batch',
            actionFallback: 'Send back-in-stock batch',
            resourceKind: 'marketing_automation.demand_batch',
            resourceId: scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotAfter: snapshots.after,
            undo: { after: snapshots.after, compensation: 'messages_already_dispatched' },
        });
    },
    async undo({ logEntry }) {
        void logEntry;
    },
    async redo({ input, ctx }) {
        return sendBatch.execute(input, ctx);
    },
};
registerCommand(sendBatch);
