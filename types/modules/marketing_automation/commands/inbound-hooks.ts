import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { enforceCommandOptimisticLockWithGuards } from "@open-mercato/shared/lib/crud/optimistic-lock-command";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaign, MarketingInboundHook } from "../data/entities.js";
import { inboundHookCreateSchema, inboundHookUpdateSchema } from "../data/validators.js";
import { buildMarketingLog, commandEm, readUndoPayload, requireMarketingScope, snapshotRecord, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type HookSnapshot = MarketingSnapshot & {
    campaignId: string;
    name: string;
    revokedAt: string | null;
    deletedAt: string | null;
};
function hookSnapshot(row: MarketingInboundHook): HookSnapshot {
    return {
        ...snapshotRecord(row as unknown as Record<string, unknown> & {
            id: string;
            tenantId: string;
            organizationId: string;
        }, [
            'campaignId', 'name', 'revokedAt', 'deletedAt', 'createdAt', 'updatedAt',
        ]),
        campaignId: row.campaignId,
        name: row.name,
        revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
        deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    };
}
async function restoreHook(em: EntityManager, snapshot: HookSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    let row = await findOneWithDecryption(em, MarketingInboundHook, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingInboundHook, { id: snapshot.id, ...scope, campaignId: snapshot.campaignId, name: snapshot.name });
        em.persist(row);
    }
    row.name = snapshot.name;
    row.campaignId = snapshot.campaignId;
    row.revokedAt = snapshot.revokedAt ? new Date(snapshot.revokedAt) : null;
    row.deletedAt = snapshot.deletedAt ? new Date(snapshot.deletedAt) : null;
    await em.flush();
    return row;
}
const createHook: CommandHandler<Record<string, unknown>, {
    id: string;
}> = {
    id: 'marketing_automation.inbound_hooks.create',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = inboundHookCreateSchema.safeParse(raw);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            throw new CrudHttpError(400, { error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' });
        }
        return withMarketingCommandWrite(ctx, async (em) => {
            const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: parsed.data.campaignId, ...scope, deletedAt: null }, undefined, scope);
            if (!campaign)
                throw new CrudHttpError(404, { error: 'Campaign not found', code: 'marketing_automation.errors.campaignNotFound' });
            const hook = em.create(MarketingInboundHook, { ...scope, campaignId: campaign.id, name: parsed.data.name });
            em.persist(hook);
            await em.flush();
            return { id: hook.id };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingInboundHook, { id: result.id, ...scope }, undefined, scope);
        return row ? hookSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as HookSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.inbound_hooks.create',
            actionFallback: 'Create inbound hook',
            resourceKind: 'marketing_automation.inbound_hook',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<HookSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingInboundHook, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.deletedAt = new Date();
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<HookSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo inbound hook create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreHook(em, { ...after, deletedAt: null }); });
        return { id: after.id };
    },
};
const updateHook: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.inbound_hooks.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingInboundHook, { id, ...scope, deletedAt: null }, undefined, scope);
        return { before: row ? hookSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = inboundHookUpdateSchema.safeParse(raw);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            throw new CrudHttpError(400, { error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' });
        }
        const id = typeof raw.id === 'string' ? raw.id : '';
        return withMarketingCommandWrite(ctx, async (em) => {
            const hook = await findOneWithDecryption(em, MarketingInboundHook, { id, ...scope, deletedAt: null }, undefined, scope);
            if (!hook)
                throw new CrudHttpError(404, { error: 'Not found' });
            await enforceCommandOptimisticLockWithGuards(ctx.container, {
                resourceKind: 'marketing_automation.inbound_hook',
                resourceId: hook.id,
                current: hook.updatedAt,
                expected: parsed.data.updatedAt,
                request: ctx.request ?? null,
            });
            if (parsed.data.name !== undefined)
                hook.name = parsed.data.name;
            if (parsed.data.revoked !== undefined)
                hook.revokedAt = parsed.data.revoked ? (hook.revokedAt ?? new Date()) : null;
            await em.flush();
            return { id: hook.id, name: hook.name, revokedAt: hook.revokedAt ? hook.revokedAt.toISOString() : null, updatedAt: hook.updatedAt.toISOString() };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingInboundHook, { id: String(result.id), ...scope }, undefined, scope);
        return row ? hookSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as HookSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.inbound_hooks.update',
            actionFallback: 'Update inbound hook',
            resourceKind: 'marketing_automation.inbound_hook',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<HookSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreHook(em, before); });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<HookSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo inbound hook update without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreHook(em, after); });
        return { id: after.id };
    },
};
const deleteHook: CommandHandler<{
    id: string;
}, {
    ok: true;
}> = {
    id: 'marketing_automation.inbound_hooks.delete',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingInboundHook, { id: raw.id, ...scope, deletedAt: null }, undefined, scope);
        return { before: row ? hookSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const hook = await findOneWithDecryption(em, MarketingInboundHook, { id: raw.id, ...scope, deletedAt: null }, undefined, scope);
            if (!hook)
                throw new CrudHttpError(404, { error: 'Not found' });
            await enforceCommandOptimisticLockWithGuards(ctx.container, {
                resourceKind: 'marketing_automation.inbound_hook',
                resourceId: hook.id,
                current: hook.updatedAt,
                expected: undefined,
                request: ctx.request ?? null,
            });
            hook.deletedAt = new Date();
            await em.flush();
            return { ok: true as const };
        });
    },
    async buildLog({ snapshots }) {
        const before = snapshots.before as HookSnapshot | undefined;
        if (!before)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.inbound_hooks.delete',
            actionFallback: 'Delete inbound hook',
            resourceKind: 'marketing_automation.inbound_hook',
            resourceId: before.id,
            tenantId: before.tenantId,
            organizationId: before.organizationId,
            snapshotBefore: before,
            undo: { before },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<HookSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreHook(em, { ...before, deletedAt: null }); });
    },
    async redo({ input, ctx }) {
        return deleteHook.execute(input, ctx);
    },
};
registerCommand(createHook);
registerCommand(updateHook);
registerCommand(deleteHook);
