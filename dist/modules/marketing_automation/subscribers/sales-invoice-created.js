import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'sales.invoice.created',
    persistent: true,
    id: 'marketing_automation:invoice-created',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('sales.invoice.created', payload, ctx);
}
