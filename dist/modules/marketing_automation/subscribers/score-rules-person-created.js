import { rescoreSubjectFromEvent } from "../lib/score-rule-events.js";
export const metadata = {
    event: 'customers.person.created',
    persistent: true,
    id: 'marketing_automation:score-rules-person-created',
};
export default async function handle(payload, ctx) {
    await rescoreSubjectFromEvent('customers.person.created', payload, ctx);
}
