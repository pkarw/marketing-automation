import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'cart.price.changed',
    persistent: true,
    id: 'marketing_automation:cart-price-changed',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('cart.price.changed', payload, ctx);
}
