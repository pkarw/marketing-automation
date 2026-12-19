import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'cart.cart.abandoned',
    persistent: true,
    id: 'marketing_automation:cart-abandoned',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('cart.cart.abandoned', payload, ctx);
}
