import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'warranty_claims.claim.created',
    persistent: true,
    id: 'marketing_automation:warranty-claim-created',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('warranty_claims.claim.created', payload, ctx);
}
