import { rescoreSubjectFromEvent } from "../lib/score-rule-events.js";
export const metadata = {
    event: 'customers.tag.removed',
    persistent: true,
    id: 'marketing_automation:score-rules-tag-removed',
};
export default async function handle(payload, ctx) {
    await rescoreSubjectFromEvent('customers.tag.removed', payload, ctx);
}
