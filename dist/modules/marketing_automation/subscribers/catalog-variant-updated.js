import { processBackInStockWatches } from "../lib/back-in-stock.js";
import { handleCatalogPriceChange } from "../lib/catalog-price-drop.js";
export const metadata = {
    event: 'catalog.variant.updated',
    persistent: true,
    id: 'marketing_automation:catalog-variant-updated',
};
export default async function handle(payload, ctx) {
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : null;
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : null;
    if (!tenantId || !organizationId)
        return;
    const em = ctx.resolve('em').fork();
    await handleCatalogPriceChange(em, payload);
    await processBackInStockWatches(em, { tenantId, organizationId }, new Date(), {
        catalogVariantId: typeof payload.id === 'string' ? payload.id : null,
        container: ctx,
    });
}
