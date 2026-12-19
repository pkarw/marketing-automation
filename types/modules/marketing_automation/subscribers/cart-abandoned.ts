import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'cart.cart.abandoned',
    persistent: true,
    id: 'marketing_automation:cart-abandoned',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('cart.cart.abandoned', payload, ctx);
}
