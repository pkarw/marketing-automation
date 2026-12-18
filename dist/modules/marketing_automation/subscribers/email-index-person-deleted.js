import { syncEmailIndexFromPerson } from "../lib/email-index-sync.js";
export const metadata = {
    event: 'customers.person.deleted',
    persistent: true,
    id: 'marketing_automation:email-index-person-deleted',
};
export default async function handle(payload, ctx) {
    await syncEmailIndexFromPerson(payload, ctx, true);
}
