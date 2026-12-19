import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'promotions.code.exhausted',
    persistent: true,
    id: 'marketing_automation:promotions-code-exhausted',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('promotions.code.exhausted', payload, ctx);
}
