import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'checkout.transaction.failed',
    persistent: true,
    id: 'marketing_automation:checkout-failed',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('checkout.transaction.failed', payload, ctx);
}
