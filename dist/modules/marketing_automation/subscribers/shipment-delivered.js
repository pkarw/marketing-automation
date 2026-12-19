import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'shipping_carriers.shipment.delivered',
    persistent: true,
    id: 'marketing_automation:shipment-delivered',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('shipping_carriers.shipment.delivered', payload, ctx);
}
