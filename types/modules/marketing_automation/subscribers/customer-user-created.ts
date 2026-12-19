import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customer_accounts.user.created',
    persistent: true,
    id: 'marketing_automation:customer-user-created',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('customer_accounts.user.created', payload, ctx);
}
