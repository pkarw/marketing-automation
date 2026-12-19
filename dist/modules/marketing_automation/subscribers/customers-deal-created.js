import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customers.deal.created',
    persistent: true,
    id: 'marketing_automation:deal-created',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('customers.deal.created', payload, ctx);
}
