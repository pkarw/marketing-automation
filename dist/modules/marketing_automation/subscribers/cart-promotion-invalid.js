import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'cart.promotion.no_longer_valid',
    persistent: true,
    id: 'marketing_automation:cart-promotion-invalid',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('cart.promotion.no_longer_valid', payload, ctx);
}
