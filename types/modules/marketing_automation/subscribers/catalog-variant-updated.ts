import type { EntityManager } from "@mikro-orm/postgresql";
import { processBackInStockWatches } from "../lib/back-in-stock.js";
import { handleCatalogPriceChange } from "../lib/catalog-price-drop.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'catalog.variant.updated',
    persistent: true,
    id: 'marketing_automation:catalog-variant-updated',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : null;
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : null;
    if (!tenantId || !organizationId)
        return;
    const em = (ctx.resolve('em') as EntityManager).fork();
    await handleCatalogPriceChange(em, payload);
    await processBackInStockWatches(em, { tenantId, organizationId }, new Date(), {
        catalogVariantId: typeof payload.id === 'string' ? payload.id : null,
        container: ctx as unknown as {
            resolve: <T>(name: string) => T;
        },
    });
}
