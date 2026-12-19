import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingHoldoutGroup } from "../data/entities.js";
import { clampHoldoutPercent } from "../lib/engine/holdout.js";
import { buildMarketingLog, commandEm, readUndoPayload, requireMarketingScope, snapshotRecord, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type HoldoutSnapshot = MarketingSnapshot & {
    name: string;
    scope: string;
    campaignId: string | null;
    salesChannelId: string | null;
    holdoutPercent: number;
    status: string;
    startsAt: string | null;
    endsAt: string | null;
    autoEnd: boolean;
};
function holdoutSnapshot(row: MarketingHoldoutGroup): HoldoutSnapshot {
    return {
        ...snapshotRecord(row as unknown as Record<string, unknown> & {
            id: string;
            tenantId: string;
            organizationId: string;
        }, [
            'name', 'scope', 'campaignId', 'salesChannelId', 'holdoutPercent', 'status', 'startsAt', 'endsAt', 'autoEnd',
        ]),
        name: row.name,
        scope: row.scope,
        campaignId: row.campaignId ?? null,
        salesChannelId: row.salesChannelId ?? null,
        holdoutPercent: row.holdoutPercent,
        status: row.status,
        startsAt: row.startsAt ? row.startsAt.toISOString() : null,
        endsAt: row.endsAt ? row.endsAt.toISOString() : null,
        autoEnd: row.autoEnd,
    };
}
async function restoreHoldout(em: EntityManager, snapshot: HoldoutSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    let row = await findOneWithDecryption(em, MarketingHoldoutGroup, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingHoldoutGroup, { id: snapshot.id, ...scope, name: snapshot.name, scope: snapshot.scope as 'global' | 'campaign', holdoutPercent: snapshot.holdoutPercent });
        em.persist(row);
    }
    row.name = snapshot.name;
    row.holdoutPercent = snapshot.holdoutPercent;
    row.status = snapshot.status as MarketingHoldoutGroup['status'];
    row.endsAt = snapshot.endsAt ? new Date(snapshot.endsAt) : null;
    row.autoEnd = snapshot.autoEnd;
    await em.flush();
    return row;
}
const createSchema = z.object({
    name: z.string().trim().min(1).max(120),
    scope: z.enum(['global', 'campaign']).default('global'),
    campaignId: z.string().uuid().nullable().optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
    holdoutPercent: z.number().min(5).max(20).default(10),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    autoEnd: z.boolean().optional(),
    activate: z.boolean().optional(),
});
const patchSchema = z.object({
    name: z.string().trim().min(1).max(120).optional(),
    holdoutPercent: z.number().min(5).max(20).optional(),
    status: z.enum(['draft', 'active', 'ended']).optional(),
    endsAt: z.string().datetime().nullable().optional(),
    autoEnd: z.boolean().optional(),
});
const createHoldout: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.holdouts.create',
    atomicReplay: true,
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = createSchema.safeParse(raw);
        if (!parsed.success)
            throw new CrudHttpError(400, { error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' });
        return withMarketingCommandWrite(ctx, async (em) => {
            if (parsed.data.scope === 'global' && parsed.data.activate) {
                const active = await findOneWithDecryption(em, MarketingHoldoutGroup, { ...scope, scope: 'global', status: 'active' }, undefined, scope);
                if (active) {
                    throw new CrudHttpError(409, { error: 'An active global holdout already exists', code: 'marketing_automation.holdout.globalActive', existingId: active.id });
                }
            }
            const row = em.create(MarketingHoldoutGroup, {
                ...scope,
                name: parsed.data.name,
                scope: parsed.data.scope,
                campaignId: parsed.data.campaignId ?? null,
                salesChannelId: parsed.data.salesChannelId ?? null,
                holdoutPercent: clampHoldoutPercent(parsed.data.holdoutPercent),
                status: parsed.data.activate ? 'active' : 'draft',
                startsAt: parsed.data.startsAt ? new Date(parsed.data.startsAt) : new Date(),
                endsAt: parsed.data.endsAt ? new Date(parsed.data.endsAt) : null,
                autoEnd: parsed.data.autoEnd ?? true,
                createdBy: ctx.auth?.sub ?? null,
            });
            em.persist(row);
            await em.flush();
            return { id: row.id, status: row.status };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingHoldoutGroup, { id: result.id, ...scope }, undefined, scope);
        return row ? holdoutSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as HoldoutSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.holdouts.create',
            actionFallback: 'Create holdout',
            resourceKind: 'marketing_automation.holdout',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotAfter: after,
            undo: { after },
        });
    },
    async undo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<HoldoutSnapshot>>(logEntry)?.after;
        if (!after)
            return;
        await withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingHoldoutGroup, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            row.status = 'ended';
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<HoldoutSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo holdout create without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreHoldout(em, after); });
        return { id: after.id, status: after.status };
    },
};
const updateHoldout: CommandHandler<Record<string, unknown>, {
    id: string;
    status: string;
}> = {
    id: 'marketing_automation.holdouts.update',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const id = typeof raw.id === 'string' ? raw.id : '';
        const row = await findOneWithDecryption(commandEm(ctx), MarketingHoldoutGroup, { id, ...scope }, undefined, scope);
        return { before: row ? holdoutSnapshot(row) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = patchSchema.safeParse(raw);
        if (!parsed.success)
            throw new CrudHttpError(400, { error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' });
        const id = typeof raw.id === 'string' ? raw.id : '';
        return withMarketingCommandWrite(ctx, async (em) => {
            const row = await findOneWithDecryption(em, MarketingHoldoutGroup, { id, ...scope }, undefined, scope);
            if (!row)
                throw new CrudHttpError(404, { error: 'Not found' });
            if (parsed.data.name)
                row.name = parsed.data.name;
            if (parsed.data.holdoutPercent != null)
                row.holdoutPercent = clampHoldoutPercent(parsed.data.holdoutPercent);
            if (parsed.data.status)
                row.status = parsed.data.status;
            if (parsed.data.endsAt !== undefined)
                row.endsAt = parsed.data.endsAt ? new Date(parsed.data.endsAt) : null;
            if (parsed.data.autoEnd !== undefined)
                row.autoEnd = parsed.data.autoEnd;
            await em.flush();
            return { id: row.id, status: row.status };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingHoldoutGroup, { id: result.id, ...scope }, undefined, scope);
        return row ? holdoutSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as HoldoutSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.holdouts.update',
            actionFallback: 'Update holdout',
            resourceKind: 'marketing_automation.holdout',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const before = readUndoPayload<MarketingUndoPayload<HoldoutSnapshot>>(logEntry)?.before;
        if (!before)
            return;
        await withMarketingCommandWrite(ctx, async (em) => { await restoreHoldout(em, before); });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<HoldoutSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo holdout update without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreHoldout(em, after); });
        return { id: after.id, status: after.status };
    },
};
registerCommand(createHoldout);
registerCommand(updateHoldout);
