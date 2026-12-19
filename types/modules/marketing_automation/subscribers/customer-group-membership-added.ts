import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customer_groups.membership.added',
    persistent: true,
    id: 'marketing_automation:customer-group-membership-added',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('customer_groups.membership.added', payload, ctx);
}
