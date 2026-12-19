import { resolveAvailability, availabilityItemKey } from "@open-mercato/shared/lib/availability";
const CACHE = new Map();
const CACHE_TTL_MS = 30000;
function cacheKey(scope, items, bypass) {
    const ids = items.map((item) => `${item.catalogProductId}:${item.catalogVariantId ?? ''}`).sort().join('|');
    return `${scope.tenantId}:${scope.organizationId}:${bypass ? 'live' : 'cached'}:${ids}`;
}
/**
 * One availability call for every unique product/variant in a send batch.
 *
 * Broadcasts default to 500 recipients. Resolving per recipient would hammer WMS; this batches unique
 * ids and reuses the answer for the rest of the batch.
 */
export async function resolveAvailabilityBatch(scope, items, options) {
    const unique = new Map();
    for (const item of items) {
        if (!item.catalogProductId)
            continue;
        unique.set(`${item.catalogProductId}:${item.catalogVariantId ?? ''}`, {
            catalogProductId: item.catalogProductId,
            catalogVariantId: item.catalogVariantId ?? null,
            quantity: item.quantity ?? 1,
        });
    }
    const list = [...unique.values()];
    if (list.length === 0)
        return {};
    const bypass = options?.bypassCache === true;
    const key = cacheKey(scope, list, bypass);
    const cached = CACHE.get(key);
    if (!bypass && cached && Date.now() - cached.at < CACHE_TTL_MS)
        return cached.byItem;
    try {
        const result = await resolveAvailability({
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            items: list,
            warehouseIds: options?.warehouseIds ?? null,
            bypassCache: bypass,
        }, { container: options?.container ?? null });
        CACHE.set(key, { at: Date.now(), byItem: result.byItem });
        return result.byItem;
    }
    catch {
        const fallback = {};
        for (const item of list) {
            fallback[availabilityItemKey(item)] = {
                state: 'not_tracked',
                availableQuantity: null,
                canFulfil: true,
                leadTimeDays: null,
                releaseAt: null,
                isAuthoritative: false,
                policySourceId: null,
            };
        }
        return fallback;
    }
}
export function resetAvailabilityBatchCache() {
    CACHE.clear();
}
