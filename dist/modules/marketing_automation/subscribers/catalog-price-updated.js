import { handleCatalogPriceChange } from "../lib/catalog-price-drop.js";
export const metadata = {
    event: 'catalog.price.updated',
    persistent: true,
    id: 'marketing_automation:catalog-price-updated',
};
export default async function handle(payload, ctx) {
    const em = ctx.resolve('em').fork();
    await handleCatalogPriceChange(em, payload);
}
