import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'checkout.transaction.completed',
    persistent: true,
    id: 'marketing_automation:checkout-completed',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('checkout.transaction.completed', payload, ctx);
}
