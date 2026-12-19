import { UniqueConstraintViolationException } from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { enforceCommandOptimisticLockWithGuards } from "@open-mercato/shared/lib/crud/optimistic-lock-command";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingContentBlock } from "../data/entities.js";
import { contentBlockCreateSchema, contentBlockUpdateSchema } from "../data/validators.js";
import { buildMarketingLog, commandEm, readUndoPayload, requireMarketingScope, snapshotRecord, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type BlockSnapshot = MarketingSnapshot & {
    key: string;
    name: string;
    html: string;
    deletedAt: string | null;
};
function blockSnapshot(row: MarketingContentBlock): BlockSnapshot {
    return {
        ...snapshotRecord(row as unknown as Record<string, unknown> & {
            id: string;
            tenantId: string;
            organizationId: string;
        }, [
            'key', 'name', 'html', 'deletedAt', 'createdAt', 'updatedAt',
        ]),
        key: row.key,
        name: row.name,
        html: row.html,
        deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    };
}
async function restoreBlock(em: EntityManager, snapshot: BlockSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    let row = await findOneWithDecryption(em, MarketingContentBlock, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingContentBlock, { id: snapshot.id, ...scope, key: snapshot.key, name: snapshot.name, html: snapshot.html });
        em.persist(row);
    }
    row.key = snapshot.key;
    row.name = snapshot.name;
    row.html = snapshot.html;
    row.deletedAt = snapshot.deletedAt ? new Date(snapshot.deletedAt) : null;
    await em.flush();
    return row;
}
const createBlock: CommandHandler<Record<string, unknown>, {
    id: string;
    updatedAt: string;
}> = {
    id: 'marketing_automation.content_blocks.create',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = contentBlockCreateSchema.safeParse(raw);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            throw new CrudHttpError(400, { error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' });
        }
        return withMarketingCommandWrite(ctx, async (em) => {
            const block = em.create(MarketingContentBlock, { ...scope, key: parsed.data.key, name: parsed.data.name, html: parsed.data.html, deletedAt: null });
            try {
                em.persist(block);
                await em.flush();
            }
            catch (error) {
                if (error instanceof UniqueConstraintViolationException) {
                    throw new CrudHttpError(409, { error: `A block with the key "${parsed.data.key}" already exists`, code: 'marketing_automation.errors.blockKeyTaken' });
                }
                throw error;
            }
            return { id: block.id, updatedAt: block.updatedAt.toISOString() };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingContentBlock, { id: result.id, ...scope }, undefined, scope);
        return row ? blockSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as BlockSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.content_blocks.create',
            actionFallback: 'Create content block',
            resourceKind: 'marketing_automation.content_block',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<BlockSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingContentBlock, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.deletedAt = new Date();
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<BlockSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo content block create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreBlock(em, { ...after, deletedAt: null }); });
        return { id: after.id, updatedAt: typeof after.updatedAt === 'string' ? after.updatedAt : new Date().toISOString() };
    },
};
const updateBlock: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.content_blocks.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingContentBlock, { id, ...scope, deletedAt: null }, undefined, scope);
        return { before: row ? blockSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = contentBlockUpdateSchema.safeParse(raw);
        if (!parsed.success) {
            const issue = parsed.error.issues[0];
            throw new CrudHttpError(400, { error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' });
        }
        const id = typeof raw.id === 'string' ? raw.id : '';
        return withMarketingCommandWrite(ctx, async (em) => {
            const block = await findOneWithDecryption(em, MarketingContentBlock, { id, ...scope, deletedAt: null }, undefined, scope);
            if (!block)
                throw new CrudHttpError(404, { error: 'Not found' });
            await enforceCommandOptimisticLockWithGuards(ctx.container, {
                resourceKind: 'marketing_automation.content_block',
                resourceId: block.id,
                current: block.updatedAt,
                expected: parsed.data.updatedAt,
                request: ctx.request ?? null,
            });
            if (parsed.data.name !== undefined)
                block.name = parsed.data.name;
            if (parsed.data.html !== undefined)
                block.html = parsed.data.html;
            await em.flush();
            return { id: block.id, key: block.key, name: block.name, html: block.html, updatedAt: block.updatedAt.toISOString() };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingContentBlock, { id: String(result.id), ...scope }, undefined, scope);
        return row ? blockSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as BlockSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.content_blocks.update',
            actionFallback: 'Update content block',
            resourceKind: 'marketing_automation.content_block',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<BlockSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreBlock(em, before); });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<BlockSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo content block update without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreBlock(em, after); });
        return { id: after.id };
    },
};
const deleteBlock: CommandHandler<{
    id: string;
}, {
    ok: true;
}> = {
    id: 'marketing_automation.content_blocks.delete',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingContentBlock, { id: raw.id, ...scope, deletedAt: null }, undefined, scope);
        return { before: row ? blockSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const block = await findOneWithDecryption(em, MarketingContentBlock, { id: raw.id, ...scope, deletedAt: null }, undefined, scope);
            if (!block)
                throw new CrudHttpError(404, { error: 'Not found' });
            await enforceCommandOptimisticLockWithGuards(ctx.container, {
                resourceKind: 'marketing_automation.content_block',
                resourceId: block.id,
                current: block.updatedAt,
                expected: undefined,
                request: ctx.request ?? null,
            });
            block.deletedAt = new Date();
            await em.flush();
            return { ok: true as const };
        });
    },
    async buildLog({ snapshots }) {
        const before = snapshots.before as BlockSnapshot | undefined;
        if (!before)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.content_blocks.delete',
            actionFallback: 'Delete content block',
            resourceKind: 'marketing_automation.content_block',
            resourceId: before.id,
            tenantId: before.tenantId,
            organizationId: before.organizationId,
            snapshotBefore: before,
            undo: { before },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<BlockSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreBlock(em, { ...before, deletedAt: null }); });
    },
    async redo({ input, ctx }) {
        return deleteBlock.execute(input, ctx);
    },
};
registerCommand(createBlock);
registerCommand(updateBlock);
registerCommand(deleteBlock);
