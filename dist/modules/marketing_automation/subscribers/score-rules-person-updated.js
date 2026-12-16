import { rescoreSubjectFromEvent } from "../lib/score-rule-events.js";
export const metadata = {
    event: 'customers.person.updated',
    persistent: true,
    id: 'marketing_automation:score-rules-person-updated',
};
export default async function handle(payload, ctx) {
    await rescoreSubjectFromEvent('customers.person.updated', payload, ctx);
}
