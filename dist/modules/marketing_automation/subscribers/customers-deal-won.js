import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customers.deal.won',
    persistent: true,
    id: 'marketing_automation:deal-won',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('customers.deal.won', payload, ctx);
}
