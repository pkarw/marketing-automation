import { z } from "zod";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import { invoiceGuardStatus, loadInvoiceGuardPolicy, saveInvoiceGuardPolicy, sweepInvoiceGuard } from "../lib/invoice-guard.js";
import { buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, } from "./shared.js";
const upsertSchema = z.object({
    enabled: z.boolean().optional(),
    graceDays: z.number().int().min(0).max(90).optional(),
    minAmount: z.number().min(0).optional(),
    entityScope: z.enum(['company_and_contacts', 'person_only']).optional(),
    action: z.enum(['pause_until_paid', 'skip_step', 'exit_journey']).optional(),
    allowQuoteFollowup: z.boolean().optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
});
function guardSnapshot(row) {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        enabled: row.enabled,
        graceDays: row.graceDays,
        minAmount: row.minAmount,
        entityScope: row.entityScope,
        action: row.action,
        allowQuoteFollowup: row.allowQuoteFollowup,
    };
}
const upsertGuard = {
    id: 'marketing_automation.invoice_guard.upsert',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: guardSnapshot(await loadInvoiceGuardPolicy(commandEm(ctx), scope)) };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = upsertSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            await saveInvoiceGuardPolicy(em, scope, parsed.data);
            return invoiceGuardStatus(em, scope);
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return guardSnapshot(await loadInvoiceGuardPolicy(commandEm(ctx), scope));
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.invoice_guard.upsert',
            actionFallback: 'Update invoice guard',
            resourceKind: 'marketing_automation.invoice_guard',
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
            await saveInvoiceGuardPolicy(em, { tenantId: before.tenantId, organizationId: before.organizationId }, {
                enabled: before.enabled,
                graceDays: before.graceDays,
                minAmount: Number(before.minAmount),
                entityScope: before.entityScope,
                action: before.action,
                allowQuoteFollowup: before.allowQuoteFollowup,
            });
        });
    },
    async redo({ input, ctx }) {
        return upsertGuard.execute(input, ctx);
    },
};
const sweepGuard = {
    id: 'marketing_automation.invoice_guard.sweep',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { before: guardSnapshot(await loadInvoiceGuardPolicy(commandEm(ctx), scope)) };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            await sweepInvoiceGuard(em, scope, new Date());
            return invoiceGuardStatus(em, scope);
        });
    },
    async captureAfter(raw, _result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return { ...await invoiceGuardStatus(commandEm(ctx), scope), ...scope, id: (await loadInvoiceGuardPolicy(commandEm(ctx), scope)).id };
    },
    async buildLog({ snapshots, input, ctx }) {
        const scope = requireMarketingScope(ctx, input);
        const after = snapshots.after;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.invoice_guard.sweep',
            actionFallback: 'Sweep overdue invoices',
            resourceKind: 'marketing_automation.invoice_guard',
            resourceId: after?.id ?? scope.organizationId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: snapshots.after,
            undo: { before: snapshots.before, compensation: 'invoice_guard_sweep' },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await loadInvoiceGuardPolicy(em, { tenantId: before.tenantId, organizationId: before.organizationId });
            row.enabled = before.enabled;
            await em.flush();
        });
    },
    async redo({ input, ctx }) {
        return sweepGuard.execute(input, ctx);
    },
};
registerCommand(upsertGuard);
registerCommand(sweepGuard);
