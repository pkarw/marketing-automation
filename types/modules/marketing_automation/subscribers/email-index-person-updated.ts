import { syncEmailIndexFromPerson } from "../lib/email-index-sync.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customers.person.updated',
    persistent: true,
    id: 'marketing_automation:email-index-person-updated',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await syncEmailIndexFromPerson(payload, ctx);
}
