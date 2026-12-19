import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'warranty_claims.claim.status_changed',
    persistent: true,
    id: 'marketing_automation:warranty-claim-status-changed',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('warranty_claims.claim.status_changed', payload, ctx);
}
