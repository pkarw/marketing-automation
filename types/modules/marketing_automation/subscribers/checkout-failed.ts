import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'checkout.transaction.failed',
    persistent: true,
    id: 'marketing_automation:checkout-failed',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('checkout.transaction.failed', payload, ctx);
}
