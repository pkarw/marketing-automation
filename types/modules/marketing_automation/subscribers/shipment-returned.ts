import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'shipping_carriers.shipment.returned',
    persistent: true,
    id: 'marketing_automation:shipment-returned',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('shipping_carriers.shipment.returned', payload, ctx);
}
