import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customers.deal.lost',
    persistent: true,
    id: 'marketing_automation:deal-lost',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('customers.deal.lost', payload, ctx);
}
