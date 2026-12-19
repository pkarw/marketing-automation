import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'marketing_automation.product.back_in_stock',
    persistent: true,
    id: 'marketing_automation:back-in-stock',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('marketing_automation.product.back_in_stock', payload, ctx);
}
