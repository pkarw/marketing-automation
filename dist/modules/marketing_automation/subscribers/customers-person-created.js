import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customers.person.created',
    persistent: true,
    id: 'marketing_automation:person-created',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('customers.person.created', payload, ctx);
}
