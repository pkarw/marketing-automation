import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'sales.payment.created',
    persistent: true,
    id: 'marketing_automation:payment-created',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('sales.payment.created', payload, ctx);
}
