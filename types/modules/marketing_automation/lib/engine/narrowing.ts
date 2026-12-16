import { isConditionGroup } from "./audience.js";
import type { ConditionExpression, ConditionLeaf } from "./types.js";
export type NarrowingConstraint = {
    kind: 'has_tag';
    tag: string;
} | {
    kind: 'orders_count_min';
    min: number;
} | {
    kind: 'orders_total_min';
    min: number;
} | {
    kind: 'orders_days_since_last_min';
    minDays: number;
} | {
    kind: 'orders_days_since_last_max';
    maxDays: number;
} | {
    kind: 'orders_sku_contains';
    sku: string;
} | {
    kind: 'score_points_min';
    min: number;
} | {
    kind: 'survey_nps_cmp';
    operator: 'eq' | 'gt' | 'gte' | 'lt' | 'lte';
    score: number;
};
export type NarrowingPlan = {
    /** 'exact' when every leaf pushed down faithfully; 'atMost' when post-filtering is still required; 'unbounded' when no safe pushdown exists. */
    qualifier: 'exact' | 'atMost' | 'unbounded';
    constraints: NarrowingConstraint[];
};
const NON_PUSHDOWN_PREFIXES = ['address.', 'score.tier', 'segments', 'trigger.'];
function pushLeaf(leaf: ConditionLeaf): {
    constraint: NarrowingConstraint | null;
    exact: boolean;
} {
    for (const prefix of NON_PUSHDOWN_PREFIXES) {
        if (leaf.field === prefix || leaf.field.startsWith(prefix)) {
            return { constraint: null, exact: false };
        }
    }
    const num = typeof leaf.value === 'number' ? leaf.value : Number(leaf.value);
    if (leaf.field === 'tags' && leaf.operator === 'contains' && typeof leaf.value === 'string' && leaf.value.trim()) {
        return { constraint: { kind: 'has_tag', tag: leaf.value.trim() }, exact: true };
    }
    // Orders aggregates: NEVER push downward comparisons that a never-buyer (0) satisfies.
    if (leaf.field === 'orders.count' && Number.isFinite(num)) {
        if (leaf.operator === 'gt' && num >= 0) {
            return { constraint: { kind: 'orders_count_min', min: Math.floor(num) + 1 }, exact: true };
        }
        if (leaf.operator === 'gte' && num > 0) {
            return { constraint: { kind: 'orders_count_min', min: Math.ceil(num) }, exact: true };
        }
        if (leaf.operator === 'eq' && num > 0) {
            return { constraint: { kind: 'orders_count_min', min: Math.ceil(num) }, exact: false };
        }
        return { constraint: null, exact: false };
    }
    if (leaf.field === 'orders.totalGross' && Number.isFinite(num)) {
        if ((leaf.operator === 'gt' && num >= 0) || (leaf.operator === 'gte' && num > 0)) {
            return { constraint: { kind: 'orders_total_min', min: num }, exact: leaf.operator === 'gte' };
        }
        return { constraint: null, exact: false };
    }
    // Recency is widened by 1 day so floored day boundaries never exclude a matching subject.
    if (leaf.field === 'orders.daysSinceLast' && Number.isFinite(num) && num >= 0) {
        if (leaf.operator === 'gte' || leaf.operator === 'gt') {
            return {
                constraint: { kind: 'orders_days_since_last_min', minDays: Math.max(0, Math.floor(num) - 1) },
                exact: false,
            };
        }
        if (leaf.operator === 'lte' || leaf.operator === 'lt') {
            return {
                constraint: { kind: 'orders_days_since_last_max', maxDays: Math.ceil(num) + 1 },
                exact: false,
            };
        }
        return { constraint: null, exact: false };
    }
    if (leaf.field === 'orders.skus' && leaf.operator === 'contains' && typeof leaf.value === 'string' && leaf.value.trim()) {
        return { constraint: { kind: 'orders_sku_contains', sku: leaf.value.trim() }, exact: true };
    }
    // Score ledger: same never-scored zero rule as orders.count.
    if (leaf.field === 'score.points' && Number.isFinite(num)) {
        if (leaf.operator === 'gt' && num >= 0) {
            return { constraint: { kind: 'score_points_min', min: Math.floor(num) + 1 }, exact: true };
        }
        if (leaf.operator === 'gte' && num > 0) {
            return { constraint: { kind: 'score_points_min', min: Math.ceil(num) }, exact: true };
        }
        return { constraint: null, exact: false };
    }
    // survey.nps: unanswered customers have NULL and matchesAudience vetoes magnitude
    // comparisons against NULL, so EVERY comparison operator safely narrows to answerers!
    if (leaf.field === 'survey.nps' &&
        Number.isFinite(num) &&
        (leaf.operator === 'eq' || leaf.operator === 'gt' || leaf.operator === 'gte' || leaf.operator === 'lt' || leaf.operator === 'lte')) {
        return {
            constraint: { kind: 'survey_nps_cmp', operator: leaf.operator, score: num },
            exact: true,
        };
    }
    return { constraint: null, exact: false };
}
/**
 * Superset-only narrowing planner. Guarantees no subject accepted by
 * `matchesAudience` is ever excluded by the planned constraints.
 */
export function planNarrowing(expression: ConditionExpression | null | undefined): NarrowingPlan {
    if (!expression) {
        return { qualifier: 'exact', constraints: [] };
    }
    if (!isConditionGroup(expression)) {
        const pushed = pushLeaf(expression);
        if (!pushed.constraint)
            return { qualifier: 'unbounded', constraints: [] };
        return { qualifier: pushed.exact ? 'exact' : 'atMost', constraints: [pushed.constraint] };
    }
    // NOT is never pushed down.
    if (expression.not) {
        return { qualifier: 'unbounded', constraints: [] };
    }
    if (expression.rules.length === 0) {
        return { qualifier: 'exact', constraints: [] };
    }
    // OR with any unpushable branch must fall back to unbounded (never union partial branches).
    if (expression.combinator === 'OR') {
        return { qualifier: 'unbounded', constraints: [] };
    }
    // AND: collect every safely pushable leaf; mark 'atMost' if any rule could not be pushed exactly.
    const constraints: NarrowingConstraint[] = [];
    let allExact = true;
    for (const rule of expression.rules) {
        const sub = planNarrowing(rule);
        if (sub.qualifier !== 'exact')
            allExact = false;
        constraints.push(...sub.constraints);
    }
    if (constraints.length === 0) {
        return { qualifier: 'unbounded', constraints: [] };
    }
    return {
        qualifier: allExact ? 'exact' : 'atMost',
        constraints,
    };
}
