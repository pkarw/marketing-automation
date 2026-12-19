import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'sales.quote.expiring',
    persistent: true,
    id: 'marketing_automation:sales-quote-expiring',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('sales.quote.expiring', payload, ctx);
}
