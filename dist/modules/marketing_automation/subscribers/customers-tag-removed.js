import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customers.tag.removed',
    persistent: true,
    id: 'marketing_automation:tag-removed',
};
export default async function handle(payload, ctx) {
    await forwardEventToCampaigns('customers.tag.removed', payload, ctx);
}
