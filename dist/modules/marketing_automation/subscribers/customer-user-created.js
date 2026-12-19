import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customer_accounts.user.created',
    persistent: true,
    id: 'marketing_automation:customer-user-created',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('customer_accounts.user.created', payload, ctx);
}
