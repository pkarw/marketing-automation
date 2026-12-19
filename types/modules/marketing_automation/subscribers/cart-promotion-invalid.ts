import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'cart.promotion.no_longer_valid',
    persistent: true,
    id: 'marketing_automation:cart-promotion-invalid',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('cart.promotion.no_longer_valid', payload, ctx);
}
