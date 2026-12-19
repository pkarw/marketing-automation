import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { enforceCommandOptimisticLockWithGuards } from "@open-mercato/shared/lib/crud/optimistic-lock-command";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { MarketingProductWatch } from "../data/entities.js";
import { startWatch } from "../lib/product-watches.js";
import { buildMarketingLog, commandEm, readUndoPayload, requireMarketingScope, snapshotRecord, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type WatchSnapshot = MarketingSnapshot & {
    subjectEntityId: string;
    sku: string;
    currencyCode: string;
    watchedPriceGross: string | null;
    deletedAt: string | null;
};
function watchSnapshot(row: MarketingProductWatch): WatchSnapshot {
    return {
        ...snapshotRecord(row as unknown as Record<string, unknown> & {
            id: string;
            tenantId: string;
            organizationId: string;
        }, [
            'subjectEntityId', 'sku', 'currencyCode', 'watchedPriceGross', 'deletedAt', 'createdAt', 'updatedAt',
        ]),
        subjectEntityId: row.subjectEntityId,
        sku: row.sku,
        currencyCode: row.currencyCode,
        watchedPriceGross: row.watchedPriceGross ?? null,
        deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    };
}
async function restoreWatch(em: EntityManager, snapshot: WatchSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    let row = await findOneWithDecryption(em, MarketingProductWatch, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingProductWatch, {
            id: snapshot.id,
            ...scope,
            subjectEntityId: snapshot.subjectEntityId,
            sku: snapshot.sku,
            currencyCode: snapshot.currencyCode,
        });
        em.persist(row);
    }
    row.deletedAt = snapshot.deletedAt ? new Date(snapshot.deletedAt) : null;
    row.watchedPriceGross = snapshot.watchedPriceGross;
    await em.flush();
    return row;
}
const createWatch: CommandHandler<Record<string, unknown>, Record<string, unknown>> = {
    id: 'marketing_automation.watches.create',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const customerId = typeof raw.customerId === 'string' ? raw.customerId : '';
        const sku = typeof raw.sku === 'string' ? raw.sku : '';
        const currencyCode = typeof raw.currencyCode === 'string' ? raw.currencyCode : '';
        return withMarketingCommandWrite(ctx, async (em) => {
            const customer = await findOneWithDecryption(em, CustomerEntity, { id: customerId, ...scope, deletedAt: null }, undefined, scope);
            if (!customer)
                throw new CrudHttpError(404, { error: 'Not found' });
            const { watch, created } = await startWatch(em, scope, { subjectEntityId: customer.id, sku, currencyCode });
            return {
                id: watch.id,
                sku: watch.sku,
                currencyCode: watch.currencyCode,
                watchedPriceGross: watch.watchedPriceGross ?? null,
                created,
                updatedAt: watch.updatedAt.toISOString(),
            };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingProductWatch, { id: String(result.id), ...scope }, undefined, scope);
        return row ? { ...watchSnapshot(row), created: result.created } : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as (WatchSnapshot & {
            created?: boolean;
        }) | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.watches.create',
            actionFallback: 'Start product watch',
            resourceKind: 'marketing_automation.product_watch',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<WatchSnapshot & {
            created?: boolean;
        }>>(logEntry)?.after;
        if (!after || after.created === false)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingProductWatch, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.deletedAt = new Date();
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<WatchSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo watch create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreWatch(em, { ...after, deletedAt: null }); });
        return { id: after.id };
    },
};
const deleteWatch: CommandHandler<{
    id: string;
}, {
    ok: true;
}> = {
    id: 'marketing_automation.watches.delete',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingProductWatch, { id: raw.id, ...scope, deletedAt: null }, undefined, scope);
        return { before: row ? watchSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        return withMarketingCommandWrite(ctx, async (em) => {
            const watch = await findOneWithDecryption(em, MarketingProductWatch, { id: raw.id, ...scope, deletedAt: null }, undefined, scope);
            if (!watch)
                throw new CrudHttpError(404, { error: 'Not found' });
            await enforceCommandOptimisticLockWithGuards(ctx.container, {
                resourceKind: 'marketing_automation.product_watch',
                resourceId: watch.id,
                current: watch.updatedAt,
                expected: undefined,
                request: ctx.request ?? null,
            });
            watch.deletedAt = new Date();
            await em.flush();
            return { ok: true as const };
        });
    },
    async buildLog({ snapshots }) {
        const before = snapshots.before as WatchSnapshot | undefined;
        if (!before)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.watches.delete',
            actionFallback: 'Stop product watch',
            resourceKind: 'marketing_automation.product_watch',
            resourceId: before.id,
            tenantId: before.tenantId,
            organizationId: before.organizationId,
            snapshotBefore: before,
            undo: { before },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<WatchSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreWatch(em, { ...before, deletedAt: null }); });
    },
    async redo({ input, ctx }) {
        return deleteWatch.execute(input, ctx);
    },
};
registerCommand(createWatch);
registerCommand(deleteWatch);
