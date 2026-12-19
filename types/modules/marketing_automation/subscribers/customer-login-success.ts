import { forwardEventToCampaigns } from "../lib/subscriber-forward.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customer_accounts.login.success',
    persistent: true,
    id: 'marketing_automation:customer-login-success',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await forwardEventToCampaigns('customer_accounts.login.success', payload, ctx);
}
