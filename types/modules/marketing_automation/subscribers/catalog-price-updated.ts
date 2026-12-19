import type { EntityManager } from "@mikro-orm/postgresql";
import { handleCatalogPriceChange } from "../lib/catalog-price-drop.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'catalog.price.updated',
    persistent: true,
    id: 'marketing_automation:catalog-price-updated',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    const em = (ctx.resolve('em') as EntityManager).fork();
    await handleCatalogPriceChange(em, payload);
}
