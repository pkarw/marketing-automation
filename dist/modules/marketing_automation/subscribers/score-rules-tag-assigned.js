import { rescoreSubjectFromEvent } from "../lib/score-rule-events.js";
export const metadata = {
    event: 'customers.tag.assigned',
    persistent: true,
    id: 'marketing_automation:score-rules-tag-assigned',
};
export default async function handle(payload, ctx) {
    await rescoreSubjectFromEvent('customers.tag.assigned', payload, ctx);
}
