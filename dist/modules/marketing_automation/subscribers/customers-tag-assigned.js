import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customers.tag.assigned',
    persistent: true,
    id: 'marketing_automation:tag-assigned',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('customers.tag.assigned', payload, ctx);
}
