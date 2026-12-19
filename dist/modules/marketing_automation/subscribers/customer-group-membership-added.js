import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customer_groups.membership.added',
    persistent: true,
    id: 'marketing_automation:customer-group-membership-added',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('customer_groups.membership.added', payload, ctx);
}
