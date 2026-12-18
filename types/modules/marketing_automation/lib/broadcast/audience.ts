type Group = {
    operator?: string;
    rules?: unknown[];
};
function isEmptyGroup(value: unknown): boolean {
    if (!value || typeof value !== 'object')
        return true;
    const rules = (value as Group).rules;
    return Array.isArray(rules) && rules.length === 0;
}
/**
 * The people a broadcast will actually write to.
 *
 * Include minus exclude. An empty include means everybody subscribed; an empty exclude changes nothing.
 */
export function withAudienceExcluded(include: unknown, exclude: unknown): unknown {
    if (exclude == null || isEmptyGroup(exclude))
        return include ?? null;
    const omitted = { operator: 'NOT', rules: [exclude] };
    if (include == null || isEmptyGroup(include))
        return omitted;
    return { operator: 'AND', rules: [include, omitted] };
}
