import type { EntityManager } from "@mikro-orm/postgresql";
import { processBackInStockWatches } from "../lib/back-in-stock.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'wms.inventory.released',
    persistent: true,
    id: 'marketing_automation:wms-inventory-released',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    const tenantId = typeof payload.tenantId === 'string' ? payload.tenantId : null;
    const organizationId = typeof payload.organizationId === 'string' ? payload.organizationId : null;
    if (!tenantId || !organizationId)
        return;
    const em = (ctx.resolve('em') as EntityManager).fork();
    await processBackInStockWatches(em, { tenantId, organizationId }, new Date(), {
        catalogVariantId: typeof payload.catalogVariantId === 'string' ? payload.catalogVariantId : null,
        warehouseId: typeof payload.warehouseId === 'string' ? payload.warehouseId : null,
        container: ctx as unknown as {
            resolve: <T>(name: string) => T;
        },
    });
}
