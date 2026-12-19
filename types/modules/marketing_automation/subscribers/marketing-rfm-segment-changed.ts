import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'marketing_automation.rfm.segment_changed',
    persistent: true,
    id: 'marketing_automation:rfm-segment-changed',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('marketing_automation.rfm.segment_changed', payload, ctx);
}
