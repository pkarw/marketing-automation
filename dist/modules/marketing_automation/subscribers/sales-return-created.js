import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'sales.return.created',
    persistent: true,
    id: 'marketing_automation:sales-return-created',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('sales.return.created', payload, ctx);
}
