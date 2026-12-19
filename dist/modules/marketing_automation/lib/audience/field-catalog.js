const COUNT = ['>=', '<=', '='];
const AMOUNT = ['>=', '<='];
const MEMBERSHIP = ['CONTAINS', 'NOT_CONTAINS'];
const EXACT = ['=', '!='];
const key = (path) => `marketing_automation.audience.field.${path}`;
/**
 * Ordered as somebody reasons about a customer, not as the document is laid out: who they are on a list
 * first, because that is what most campaigns target; the rarely-used identity fields last.
 */
export const AUDIENCE_FIELDS = [
    { path: 'since.orders.count', group: 'journey', labelKey: key('since.orders.count'), kind: 'number', operators: COUNT, exitOnly: true, hintKey: key('since.orders.count.hint') },
    { path: 'since.orders.totalGross', group: 'journey', labelKey: key('since.orders.totalGross'), kind: 'money', operators: AMOUNT, exitOnly: true, hintKey: key('since.orders.totalGross.hint') },
    { path: 'since.days', group: 'journey', labelKey: key('since.days'), kind: 'days', operators: COUNT, exitOnly: true, hintKey: key('since.days.hint') },
    { path: 'segments', group: 'lists', labelKey: key('segments'), kind: 'inList', operators: MEMBERSHIP, optionSource: 'segments' },
    { path: 'tags', group: 'lists', labelKey: key('tags'), kind: 'inList', operators: MEMBERSHIP, optionSource: 'tags' },
    { path: 'staticLists', group: 'lists', labelKey: key('staticLists'), kind: 'text', operators: ['CONTAINS', 'NOT_CONTAINS'], hintKey: key('staticLists.hint') },
    { path: 'deals.openCount', group: 'deals', labelKey: key('deals.openCount'), kind: 'number', operators: COUNT, min: 0, hintKey: key('deals.openCount.hint') },
    { path: 'deals.openValue', group: 'deals', labelKey: key('deals.openValue'), kind: 'money', operators: AMOUNT, min: 0 },
    { path: 'deals.lastOutcome', group: 'deals', labelKey: key('deals.lastOutcome'), kind: 'text', operators: EXACT },
    { path: 'deals.daysSinceClosed', group: 'deals', labelKey: key('deals.daysSinceClosed'), kind: 'days', operators: AMOUNT, min: 0, hintKey: key('deals.daysSinceClosed.hint') },
    {
        path: 'consent.email',
        group: 'consent',
        labelKey: key('consent.email'),
        kind: 'choice',
        operators: EXACT,
        optionSource: 'consentStates',
        hintKey: `${key('consent.email')}.hint`,
    },
    { path: 'orders.count', group: 'orders', labelKey: key('orders.count'), kind: 'number', operators: COUNT, min: 0 },
    { path: 'orders.totalGross', group: 'orders', labelKey: key('orders.totalGross'), kind: 'money', operators: AMOUNT, min: 0 },
    { path: 'orders.averageGross', group: 'orders', labelKey: key('orders.averageGross'), kind: 'money', operators: AMOUNT, min: 0 },
    {
        path: 'orders.daysSinceLast',
        group: 'orders',
        labelKey: key('orders.daysSinceLast'),
        kind: 'days',
        operators: AMOUNT,
        min: 0,
        // Worth saying on the screen: this is the one field where "no data" is not zero, and an author who
        // assumes otherwise writes a win-back campaign that targets people who have never bought anything.
        hintKey: `${key('orders.daysSinceLast')}.hint`,
    },
    { path: 'orders.categories', group: 'orders', labelKey: key('orders.categories'), kind: 'inList', operators: MEMBERSHIP, optionSource: 'categories' },
    /**
     * Typed rather than picked, unlike every other list field.
     *
     * A shop's categories and channels are a handful; its products are not, and a dropdown of ten thousand
     * SKUs is not a dropdown. Until there is a searching picker this stays a text box with a hint, which is
     * honest about what it wants — the code as it appears on the order.
     */
    {
        path: 'orders.skus',
        group: 'orders',
        labelKey: key('orders.skus'),
        kind: 'text',
        operators: MEMBERSHIP,
        hintKey: `${key('orders.skus')}.hint`,
    },
    { path: 'orders.channels', group: 'orders', labelKey: key('orders.channels'), kind: 'inList', operators: MEMBERSHIP, optionSource: 'channels' },
    {
        path: 'rfm.recency',
        group: 'value',
        labelKey: key('rfm.recency'),
        kind: 'number',
        operators: COUNT,
        min: 1,
        max: 5,
        hintKey: `${key('rfm')}.hint`,
    },
    { path: 'rfm.frequency', group: 'value', labelKey: key('rfm.frequency'), kind: 'number', operators: COUNT, min: 1, max: 5, hintKey: `${key('rfm')}.hint` },
    { path: 'rfm.monetary', group: 'value', labelKey: key('rfm.monetary'), kind: 'number', operators: COUNT, min: 1, max: 5, hintKey: `${key('rfm')}.hint` },
    { path: 'value.projectedAnnualGross', group: 'value', labelKey: key('value.projectedAnnualGross'), kind: 'money', operators: AMOUNT, min: 0 },
    { path: 'value.grossPercentile', group: 'value', labelKey: key('value.grossPercentile'), kind: 'number', operators: AMOUNT, min: 0, max: 100 },
    { path: 'score.points', group: 'loyalty', labelKey: key('score.points'), kind: 'number', operators: COUNT },
    { path: 'score.tier', group: 'loyalty', labelKey: key('score.tier'), kind: 'choice', operators: EXACT, optionSource: 'tiers' },
    {
        path: 'score.tierRank',
        group: 'loyalty',
        labelKey: key('score.tierRank'),
        kind: 'number',
        operators: AMOUNT,
        hintKey: `${key('score.tierRank')}.hint`,
    },
    { path: 'engagement.sent', group: 'engagement', labelKey: key('engagement.sent'), kind: 'number', operators: COUNT, min: 0 },
    { path: 'engagement.opened', group: 'engagement', labelKey: key('engagement.opened'), kind: 'number', operators: COUNT, min: 0 },
    { path: 'engagement.clicked', group: 'engagement', labelKey: key('engagement.clicked'), kind: 'number', operators: COUNT, min: 0 },
    {
        path: 'engagement.daysSinceEngaged',
        group: 'engagement',
        labelKey: key('engagement.daysSinceEngaged'),
        kind: 'days',
        operators: AMOUNT,
        min: 0,
        hintKey: `${key('engagement.daysSinceEngaged')}.hint`,
    },
    { path: 'address.country', group: 'location', labelKey: key('address.country'), kind: 'text', operators: EXACT },
    { path: 'address.city', group: 'location', labelKey: key('address.city'), kind: 'text', operators: EXACT },
    { path: 'address.postalCode', group: 'location', labelKey: key('address.postalCode'), kind: 'text', operators: EXACT },
    {
        path: 'survey.nps',
        group: 'survey',
        labelKey: key('survey.nps'),
        kind: 'number',
        operators: AMOUNT,
        min: 0,
        max: 10,
        hintKey: `${key('survey.nps')}.hint`,
    },
    { path: 'predictive.churnRisk', group: 'predictive', labelKey: key('predictive.churnRisk'), kind: 'text', operators: EXACT },
    { path: 'predictive.ltvTier', group: 'predictive', labelKey: key('predictive.ltvTier'), kind: 'text', operators: EXACT },
    { path: 'predictive.nextOrderDays', group: 'predictive', labelKey: key('predictive.nextOrderDays'), kind: 'days', operators: ['<=', '>='] },
    { path: 'customer.locale', group: 'customer', labelKey: key('customer.locale'), kind: 'choice', operators: EXACT, optionSource: 'locales' },
    { path: 'customer.email', group: 'customer', labelKey: key('customer.email'), kind: 'text', operators: ['=', '!=', 'CONTAINS'] },
    { path: 'customer.displayName', group: 'customer', labelKey: key('customer.displayName'), kind: 'text', operators: ['=', '!=', 'CONTAINS'] },
];
export const AUDIENCE_FIELD_GROUPS = [
    'journey', 'lists', 'deals', 'consent', 'orders', 'value', 'predictive', 'loyalty', 'engagement', 'location', 'survey', 'customer',
];
/** Exit criteria see `since.*` first. The entry audience does not see those fields at all. */
export function fieldsForExit(fields = AUDIENCE_FIELDS) {
    return [...fields].sort((left, right) => Number(right.exitOnly === true) - Number(left.exitOnly === true));
}
export function fieldsForAudience(fields = AUDIENCE_FIELDS) {
    return fields.filter((field) => field.exitOnly !== true);
}
/** The three email-consent states an audience can name. Labels come from i18n, not from here. */
export const CONSENT_EMAIL_STATES = ['subscribed', 'unsubscribed', 'unrecorded'];
export function findAudienceField(path) {
    const extra = listRegisteredSegmentFieldsSafe();
    return [...AUDIENCE_FIELDS, ...extra].find((field) => field.path === path);
}
function listRegisteredSegmentFieldsSafe() {
    try {
        const registry = globalThis;
        const state = registry[Symbol.for('@piotrkarwatka/marketing-automation/sdk/registry')];
        if (!state?.segments)
            return [];
        return [...state.segments.values()].flatMap((source) => source.fields);
    }
    catch {
        return [];
    }
}
export function allAudienceFields() {
    return [...AUDIENCE_FIELDS, ...listRegisteredSegmentFieldsSafe()];
}
/**
 * Whether a rule can be shown in the guided editor at all.
 *
 * A campaign authored through the raw builder may compare a path this catalogue does not describe, or use
 * an operator it does not offer for that path. Those rules are real and must keep working, so the screen
 * shows them read-only rather than rewriting them into something it can edit — silently changing somebody's
 * audience is worse than admitting one rule needs the advanced view.
 */
export function isEditableRule(path, operator) {
    const field = findAudienceField(path);
    return !!field && field.operators.includes(operator);
}
