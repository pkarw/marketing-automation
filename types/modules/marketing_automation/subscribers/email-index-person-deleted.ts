import { syncEmailIndexFromPerson } from "../lib/email-index-sync.js";
import type { SubscriberContext } from "../lib/subscriber-forward.js";
export const metadata = {
    event: 'customers.person.deleted',
    persistent: true,
    id: 'marketing_automation:email-index-person-deleted',
};
export default async function handle(payload: Record<string, unknown>, ctx: SubscriberContext): Promise<void> {
    await syncEmailIndexFromPerson(payload, ctx, true);
}
