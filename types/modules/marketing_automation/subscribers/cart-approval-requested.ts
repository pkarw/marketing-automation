import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'cart.approval.requested',
    persistent: true,
    id: 'marketing_automation:cart-approval-requested',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('cart.approval.requested', payload, ctx);
}
