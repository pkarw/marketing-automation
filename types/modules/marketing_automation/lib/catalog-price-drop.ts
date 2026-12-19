import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingProductWatch } from "../data/entities.js";
import { loadCurrentPrices } from "./product-watches.js";
import { decidePriceDrop } from "./engine/price-watch.js";
import { emitMarketingAutomationEvent } from "../events.js";
import { resolvePriceDropAudience } from "./price-drop-targeting.js";
import { DEFAULT_PRICE_DROP_CONFIG } from "./attribution-config.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export async function handleCatalogPriceChange(em: EntityManager, payload: Record<string, unknown>): Promise<number> {
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : null;
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : null;
    if (!tenantId || !organizationId)
        return 0;
    const scope = { tenantId, organizationId };
    const watches = await findWithDecryption(em, MarketingProductWatch, { ...scope, watchKind: 'price_drop', deletedAt: null }, { limit: 2000 }, scope);
    if (watches.length === 0)
        return 0;
    const now = new Date();
    let fired = 0;
    const byCurrency = new Map<string, MarketingProductWatch[]>();
    for (const watch of watches) {
        const group = byCurrency.get(watch.currencyCode) ?? [];
        group.push(watch);
        byCurrency.set(watch.currencyCode, group);
    }
    for (const [currency, group] of byCurrency) {
        const prices = await loadCurrentPrices(em, scope, currency, [...new Set(group.map((watch) => watch.sku))]);
        for (const watch of group) {
            const decision = decidePriceDrop({
                watchedPriceGross: watch.watchedPriceGross,
                currentPriceGross: prices.get(watch.sku) ?? null,
                notifiedAt: watch.notifiedAt,
                now,
                minimumDropPercent: DEFAULT_PRICE_DROP_CONFIG.minimumDropPercent,
                cooldownDays: DEFAULT_PRICE_DROP_CONFIG.cooldownDays,
            });
            if (!decision.fire)
                continue;
            const audience = await resolvePriceDropAudience({
                watchSubjectIds: [watch.subjectEntityId],
                includeAbandonedCarts: false,
                catalogProductId: watch.catalogProductId,
            });
            watch.notifiedAt = now;
            watch.notifiedCount = (watch.notifiedCount ?? 0) + 1;
            watch.watchedPriceGross = String(decision.current);
            for (const subjectEntityId of audience.subjectEntityIds) {
                await emitMarketingAutomationEvent('marketing_automation.product.price_dropped', {
                    entityId: subjectEntityId,
                    tenantId,
                    organizationId,
                    sku: watch.sku,
                    currencyCode: watch.currencyCode,
                    previousPrice: String(decision.previous),
                    currentPrice: String(decision.current),
                    dropPercent: String(decision.dropPercent),
                }, { persistent: true });
                fired += 1;
            }
        }
    }
    await em.flush();
    return fired;
}
