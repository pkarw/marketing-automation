import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
/**
 * Not emitted by core. `customers-deal-updated` forwards this id after it reads a fresh stage
 * transition, so a journey can subscribe to a stage change without a second platform event.
 */
export const metadata = {
    event: 'customers.deal.stage_changed',
    persistent: true,
    id: 'marketing_automation:deal-stage-changed',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('customers.deal.stage_changed', payload, ctx);
}
