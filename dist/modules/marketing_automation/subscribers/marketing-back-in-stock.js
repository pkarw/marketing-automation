import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'marketing_automation.product.back_in_stock',
    persistent: true,
    id: 'marketing_automation:back-in-stock',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('marketing_automation.product.back_in_stock', payload, ctx);
}
