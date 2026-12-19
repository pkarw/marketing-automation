export const EMPTY_VISIBILITY = {
    enabled: false,
    combinator: 'and',
    rules: [],
};
function valuesFor(persona, dimension) {
    if (dimension === 'segment')
        return persona.segments ?? [];
    if (dimension === 'customer_groups')
        return persona.customerGroups ?? [];
    if (dimension === 'rfm')
        return persona.rfm ? [persona.rfm] : [];
    return persona.locale ? [persona.locale] : [];
}
function matchesRule(rule, persona) {
    const have = new Set(valuesFor(persona, rule.dimension).map((value) => value.toLowerCase()));
    const wanted = rule.values.map((value) => value.toLowerCase());
    const hit = wanted.some((value) => have.has(value));
    return rule.operator === 'not_in' ? !hit : hit;
}
/** True when the block should render for this persona. Disabled or empty rules show the block. */
export function blockVisibleFor(policy, persona) {
    if (!policy?.enabled || policy.rules.length === 0)
        return true;
    if (!persona)
        return true;
    const results = policy.rules.map((rule) => matchesRule(rule, persona));
    return policy.combinator === 'or' ? results.some(Boolean) : results.every(Boolean);
}
export function visibilityBadgeLabel(policy) {
    if (!policy?.enabled || policy.rules.length === 0)
        return null;
    const first = policy.rules[0];
    const extra = policy.rules.length - 1;
    return extra > 0 ? `${first.dimension} +${extra}` : first.dimension;
}
