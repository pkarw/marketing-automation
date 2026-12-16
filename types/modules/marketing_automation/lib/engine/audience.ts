import type { ComparisonOperator, ConditionExpression, ConditionGroup, ConditionLeaf, SubjectDocument } from "./types.js";
const MAGNITUDE_OPERATORS = new Set<ComparisonOperator>(['gt', 'gte', 'lt', 'lte']);
export function isConditionGroup(expr: ConditionExpression): expr is ConditionGroup {
    return 'combinator' in expr && Array.isArray((expr as ConditionGroup).rules);
}
export function readFieldPath(doc: Record<string, unknown>, fieldPath: string): unknown {
    const parts = fieldPath.split('.').filter(Boolean);
    let current: unknown = doc;
    for (const part of parts) {
        if (current == null || typeof current !== 'object')
            return undefined;
        current = (current as Record<string, unknown>)[part];
    }
    return current;
}
function isEmptyValue(value: unknown): boolean {
    if (value === null || value === undefined)
        return true;
    if (typeof value === 'string')
        return value.trim().length === 0;
    if (Array.isArray(value))
        return value.length === 0;
    return false;
}
function toComparableNumber(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value))
        return value;
    if (typeof value === 'string' && value.trim() !== '') {
        const parsed = Number(value);
        if (Number.isFinite(parsed))
            return parsed;
    }
    return null;
}
function evaluateLeaf(leaf: ConditionLeaf, doc: Record<string, unknown>): boolean {
    const actual = readFieldPath(doc, leaf.field);
    const expected = leaf.value;
    if (leaf.operator === 'is_empty')
        return isEmptyValue(actual);
    if (leaf.operator === 'is_not_empty')
        return !isEmptyValue(actual);
    // Critical invariant from spec: magnitude comparisons against missing/null
    // operands MUST evaluate false (e.g. orders.daysSinceLast <= 30 is false for
    // a customer who has never ordered).
    if (MAGNITUDE_OPERATORS.has(leaf.operator)) {
        if (actual === null || actual === undefined)
            return false;
        const leftNum = toComparableNumber(actual);
        const rightNum = toComparableNumber(expected);
        if (leftNum !== null && rightNum !== null) {
            if (leaf.operator === 'gt')
                return leftNum > rightNum;
            if (leaf.operator === 'gte')
                return leftNum >= rightNum;
            if (leaf.operator === 'lt')
                return leftNum < rightNum;
            return leftNum <= rightNum;
        }
        if (typeof actual === 'string' && typeof expected === 'string') {
            if (leaf.operator === 'gt')
                return actual > expected;
            if (leaf.operator === 'gte')
                return actual >= expected;
            if (leaf.operator === 'lt')
                return actual < expected;
            return actual <= expected;
        }
        return false;
    }
    switch (leaf.operator) {
        case 'eq':
            return actual === expected || (toComparableNumber(actual) !== null && toComparableNumber(actual) === toComparableNumber(expected));
        case 'neq':
            return !(actual === expected || (toComparableNumber(actual) !== null && toComparableNumber(actual) === toComparableNumber(expected)));
        case 'in': {
            const list = Array.isArray(expected) ? expected : [];
            if (Array.isArray(actual))
                return actual.some((item) => list.includes(item));
            return list.includes(actual);
        }
        case 'not_in': {
            const list = Array.isArray(expected) ? expected : [];
            if (Array.isArray(actual))
                return !actual.some((item) => list.includes(item));
            return !list.includes(actual);
        }
        case 'contains': {
            if (Array.isArray(actual))
                return actual.includes(expected);
            if (typeof actual === 'string' && typeof expected === 'string') {
                return actual.toLowerCase().includes(expected.toLowerCase());
            }
            return false;
        }
        case 'not_contains': {
            if (Array.isArray(actual))
                return !actual.includes(expected);
            if (typeof actual === 'string' && typeof expected === 'string') {
                return !actual.toLowerCase().includes(expected.toLowerCase());
            }
            return true;
        }
        case 'starts_with':
            return typeof actual === 'string' && typeof expected === 'string'
                ? actual.toLowerCase().startsWith(expected.toLowerCase())
                : false;
        case 'ends_with':
            return typeof actual === 'string' && typeof expected === 'string'
                ? actual.toLowerCase().endsWith(expected.toLowerCase())
                : false;
        default:
            return false;
    }
}
/**
 * Evaluates an audience condition expression against a projected SubjectDocument.
 * An empty or null expression matches every subject.
 */
export function matchesAudience(expression: ConditionExpression | null | undefined, doc: SubjectDocument | Record<string, unknown>): boolean {
    if (!expression)
        return true;
    const record = doc as Record<string, unknown>;
    if (isConditionGroup(expression)) {
        const rules = expression.rules;
        const raw = rules.length === 0
            ? true
            : expression.combinator === 'AND'
                ? rules.every((rule) => matchesAudience(rule, record))
                : rules.some((rule) => matchesAudience(rule, record));
        return expression.not ? !raw : raw;
    }
    return evaluateLeaf(expression, record);
}
