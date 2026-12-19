import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'cart.cart.converted',
    persistent: true,
    id: 'marketing_automation:cart-converted',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('cart.cart.converted', payload, ctx);
}
