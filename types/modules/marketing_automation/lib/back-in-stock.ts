import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingProductWatch } from "../data/entities.js";
import { resolveAvailabilityBatch } from "./availability.js";
import { availabilityItemKey } from "@open-mercato/shared/lib/availability";
import { isRestocked, nextBatchSize } from "./engine/back-in-stock.js";
import { emitMarketingAutomationEvent } from "../events.js";
import { CATALOG_PRODUCT_VARIANTS } from "./external/tables.js";
import { DEFAULT_BACK_IN_STOCK_CONFIG, type BackInStockConfig } from "./attribution-config.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export type WatchScope = {
    tenantId: string;
    organizationId: string;
};
export async function startBackInStockWatch(em: EntityManager, scope: WatchScope, input: {
    subjectEntityId: string;
    sku: string;
    currencyCode: string;
    catalogProductId?: string | null;
    catalogVariantId?: string | null;
    warehouseId?: string | null;
}): Promise<{
    watch: MarketingProductWatch;
    created: boolean;
}> {
    const existing = await findOneWithDecryption(em, MarketingProductWatch, {
        ...scope,
        subjectEntityId: input.subjectEntityId,
        sku: input.sku,
        watchKind: 'back_in_stock',
        deletedAt: null,
    }, undefined, scope);
    if (existing)
        return { watch: existing, created: false };
    const watch = em.create(MarketingProductWatch, {
        ...scope,
        subjectEntityId: input.subjectEntityId,
        sku: input.sku,
        watchKind: 'back_in_stock',
        warehouseId: input.warehouseId ?? null,
        catalogProductId: input.catalogProductId ?? null,
        catalogVariantId: input.catalogVariantId ?? null,
        batchStatus: 'pending',
        currencyCode: input.currencyCode,
        watchedPriceGross: null,
    });
    em.persist(watch);
    await em.flush();
    return { watch, created: true };
}
async function productIdForVariant(em: EntityManager, scope: WatchScope, variantId: string | null, fallbackSku: string): Promise<{
    productId: string | null;
    variantId: string | null;
}> {
    if (variantId) {
        const rows = await em.execute<Array<{
            id: string;
            product_id: string;
        }>>(`select id, product_id from ${CATALOG_PRODUCT_VARIANTS} where id = ? and tenant_id = ? and organization_id = ? limit 1`, [variantId, scope.tenantId, scope.organizationId]);
        if (rows[0])
            return { productId: rows[0].product_id, variantId: rows[0].id };
    }
    const rows = await em.execute<Array<{
        id: string;
        product_id: string;
    }>>(`select id, product_id from ${CATALOG_PRODUCT_VARIANTS} where sku = ? and tenant_id = ? and organization_id = ? and deleted_at is null limit 1`, [fallbackSku, scope.tenantId, scope.organizationId]);
    return { productId: rows[0]?.product_id ?? null, variantId: rows[0]?.id ?? variantId };
}
export async function processBackInStockWatches(em: EntityManager, scope: WatchScope, now: Date, options?: {
    catalogVariantId?: string | null;
    warehouseId?: string | null;
    container?: {
        resolve: <T>(name: string) => T;
    } | null;
    config?: BackInStockConfig;
}): Promise<{
    notified: number;
    halted: number;
}> {
    const config = options?.config ?? DEFAULT_BACK_IN_STOCK_CONFIG;
    const where: Record<string, unknown> = {
        ...scope,
        watchKind: 'back_in_stock',
        deletedAt: null,
        batchStatus: { $in: ['pending', 'restocked_oos'] },
    };
    if (options?.catalogVariantId)
        where.catalogVariantId = options.catalogVariantId;
    const watches = await findWithDecryption(em, MarketingProductWatch, where, { orderBy: { createdAt: 'ASC' }, limit: 500 }, scope);
    if (watches.length === 0)
        return { notified: 0, halted: 0 };
    const items = [];
    for (const watch of watches) {
        const ids = watch.catalogProductId
            ? { productId: watch.catalogProductId, variantId: watch.catalogVariantId ?? null }
            : await productIdForVariant(em, scope, watch.catalogVariantId ?? null, watch.sku);
        if (!ids.productId)
            continue;
        watch.catalogProductId = ids.productId;
        watch.catalogVariantId = ids.variantId;
        items.push({ catalogProductId: ids.productId, catalogVariantId: ids.variantId, quantity: config.minAvailable });
    }
    const availability = await resolveAvailabilityBatch(scope, items, {
        bypassCache: true,
        warehouseIds: options?.warehouseId ? [options.warehouseId] : null,
        container: options?.container ?? null,
    });
    const bySku = new Map<string, MarketingProductWatch[]>();
    for (const watch of watches) {
        const group = bySku.get(watch.sku) ?? [];
        group.push(watch);
        bySku.set(watch.sku, group);
    }
    let notified = 0;
    let halted = 0;
    for (const [, group] of bySku) {
        const sample = group[0];
        if (!sample.catalogProductId)
            continue;
        const key = availabilityItemKey({ catalogProductId: sample.catalogProductId, catalogVariantId: sample.catalogVariantId });
        const stock = availability[key];
        if (!stock || !isRestocked('out_of_stock', stock)) {
            if (stock && !stock.canFulfil) {
                for (const watch of group)
                    watch.batchStatus = 'restocked_oos';
            }
            continue;
        }
        const batch = nextBatchSize(stock.availableQuantity, config.throttleEnabled ? config.batchSize : group.length, config.haltBelow);
        if (batch <= 0) {
            halted += group.length;
            for (const watch of group)
                watch.batchStatus = 'restocked_oos';
            continue;
        }
        const slice = group.slice(0, batch);
        for (const watch of slice) {
            watch.batchStatus = 'batch_sent';
            watch.notifiedAt = now;
            watch.notifiedCount = (watch.notifiedCount ?? 0) + 1;
            await emitMarketingAutomationEvent('marketing_automation.product.back_in_stock', {
                entityId: watch.subjectEntityId,
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                sku: watch.sku,
                catalogProductId: watch.catalogProductId,
                catalogVariantId: watch.catalogVariantId,
                availableQuantity: stock.availableQuantity,
            }, { persistent: true });
            notified += 1;
        }
    }
    await em.flush();
    return { notified, halted };
}
