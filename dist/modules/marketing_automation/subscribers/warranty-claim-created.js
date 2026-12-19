import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'warranty_claims.claim.created',
    persistent: true,
    id: 'marketing_automation:warranty-claim-created',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('warranty_claims.claim.created', payload, ctx);
}
