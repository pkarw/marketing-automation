import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customer_groups.credit.limit_exceeded',
    persistent: true,
    id: 'marketing_automation:credit-limit-exceeded',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('customer_groups.credit.limit_exceeded', payload, ctx);
}
