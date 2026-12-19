import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { registerCommand } from "@open-mercato/shared/lib/commands";
import type { CommandHandler } from "@open-mercato/shared/lib/commands";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingBrandKit } from "../data/entities.js";
import { buildMarketingLog, commandEm, invalidMarketingPayload, readUndoPayload, requireMarketingScope, withMarketingCommandWrite, type MarketingSnapshot, type MarketingUndoPayload, } from "./shared.js";
type BrandSnapshot = MarketingSnapshot & {
    salesChannelId: string | null;
    kit: Record<string, unknown>;
};
function brandSnapshot(row: MarketingBrandKit): BrandSnapshot {
    return {
        id: row.id,
        tenantId: row.tenantId,
        organizationId: row.organizationId,
        salesChannelId: row.salesChannelId ?? null,
        kit: (row.kit ?? {}) as Record<string, unknown>,
    };
}
async function restoreBrand(em: EntityManager, snapshot: BrandSnapshot) {
    const scope = { tenantId: snapshot.tenantId, organizationId: snapshot.organizationId };
    let row = await findOneWithDecryption(em, MarketingBrandKit, { id: snapshot.id, ...scope }, undefined, scope);
    if (!row) {
        row = em.create(MarketingBrandKit, { id: snapshot.id, ...scope, kit: snapshot.kit, salesChannelId: snapshot.salesChannelId });
        em.persist(row);
    }
    row.kit = snapshot.kit;
    row.salesChannelId = snapshot.salesChannelId;
    await em.flush();
    return row;
}
const upsertSchema = z.object({
    salesChannelId: z.string().uuid(),
    kit: z.record(z.string(), z.unknown()).optional(),
    brandKitId: z.string().uuid().optional(),
    communicationChannelId: z.string().uuid().nullable().optional(),
});
const upsertBrand: CommandHandler<Record<string, unknown>, {
    id: string;
    salesChannelId: string | null;
}> = {
    id: 'marketing_automation.brands.upsert',
    atomicReplay: true,
    async prepare(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = upsertSchema.safeParse(raw);
        if (!parsed.success)
            return {};
        const em = commandEm(ctx);
        const kit = parsed.data.brandKitId
            ? await findOneWithDecryption(em, MarketingBrandKit, { id: parsed.data.brandKitId, ...scope }, undefined, scope)
            : await findOneWithDecryption(em, MarketingBrandKit, { ...scope, salesChannelId: parsed.data.salesChannelId }, undefined, scope);
        return { before: kit ? brandSnapshot(kit) : undefined };
    },
    async execute(raw, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const parsed = upsertSchema.safeParse(raw);
        if (!parsed.success)
            invalidMarketingPayload();
        return withMarketingCommandWrite(ctx, async (em) => {
            let kit = parsed.data.brandKitId
                ? await findOneWithDecryption(em, MarketingBrandKit, { id: parsed.data.brandKitId, ...scope }, undefined, scope)
                : await findOneWithDecryption(em, MarketingBrandKit, { ...scope, salesChannelId: parsed.data.salesChannelId }, undefined, scope);
            if (!kit) {
                const fallback = await findOneWithDecryption(em, MarketingBrandKit, { ...scope, salesChannelId: null }, undefined, scope);
                kit = em.create(MarketingBrandKit, {
                    ...scope,
                    salesChannelId: parsed.data.salesChannelId,
                    kit: parsed.data.kit ?? fallback?.kit ?? {},
                });
                em.persist(kit);
            }
            else {
                kit.salesChannelId = parsed.data.salesChannelId;
                if (parsed.data.kit)
                    kit.kit = parsed.data.kit;
            }
            await em.flush();
            return { id: kit.id, salesChannelId: kit.salesChannelId ?? null };
        });
    },
    async captureAfter(raw, result, ctx) {
        const scope = requireMarketingScope(ctx, raw);
        const row = await findOneWithDecryption(commandEm(ctx), MarketingBrandKit, { id: result.id, ...scope }, undefined, scope);
        return row ? brandSnapshot(row) : null;
    },
    async buildLog({ snapshots }) {
        const after = snapshots.after as BrandSnapshot | undefined;
        if (!after)
            return null;
        return buildMarketingLog({
            actionKey: 'marketing_automation.audit.brands.upsert',
            actionFallback: 'Update brand mapping',
            resourceKind: 'marketing_automation.brand',
            resourceId: after.id,
            tenantId: after.tenantId,
            organizationId: after.organizationId,
            snapshotBefore: snapshots.before,
            snapshotAfter: after,
            undo: { before: snapshots.before, after },
        });
    },
    async undo({ logEntry, ctx }) {
        const payload = readUndoPayload<MarketingUndoPayload<BrandSnapshot>>(logEntry);
        await withMarketingCommandWrite(ctx, async (em) => {
            if (payload?.before) {
                await restoreBrand(em, payload.before);
                return;
            }
            const after = payload?.after;
            if (!after)
                return;
            const row = await findOneWithDecryption(em, MarketingBrandKit, { id: after.id, tenantId: after.tenantId, organizationId: after.organizationId }, undefined, { tenantId: after.tenantId, organizationId: after.organizationId });
            if (!row)
                return;
            em.remove(row);
            await em.flush();
        });
    },
    async redo({ logEntry, ctx }) {
        const after = readUndoPayload<MarketingUndoPayload<BrandSnapshot>>(logEntry)?.after;
        if (!after)
            throw new CrudHttpError(409, { error: 'Cannot redo brand upsert without a snapshot' });
        await withMarketingCommandWrite(ctx, async (em) => { await restoreBrand(em, after); });
        return { id: after.id, salesChannelId: after.salesChannelId };
    },
};
registerCommand(upsertBrand);
