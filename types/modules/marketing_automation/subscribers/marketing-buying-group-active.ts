import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'marketing_automation.company.buying_group_active',
    persistent: true,
    id: 'marketing_automation:buying-group-active',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('marketing_automation.company.buying_group_active', payload, ctx);
}
