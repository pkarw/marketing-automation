import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'cart.price.changed',
    persistent: true,
    id: 'marketing_automation:cart-price-changed',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('cart.price.changed', payload, ctx);
}
