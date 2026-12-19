import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'sales.return.updated',
    persistent: true,
    id: 'marketing_automation:sales-return-updated',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('sales.return.updated', payload, ctx);
}
