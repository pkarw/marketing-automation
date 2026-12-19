import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'checkout.transaction.completed',
    persistent: true,
    id: 'marketing_automation:checkout-completed',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('checkout.transaction.completed', payload, ctx);
}
