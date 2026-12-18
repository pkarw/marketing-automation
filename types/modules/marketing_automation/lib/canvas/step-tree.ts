import { MAX_LANE_DEPTH } from "../engine/depth.js";
import { isForkStep, readChildChains, writeChildChains } from "../engine/branches.js";
import { readVariants, SPLIT_STEP_TYPE, writeVariants } from "../engine/split.js";
import type { SplitVariant } from "../engine/split.js";
import type { CampaignStep } from "../engine/types.js";
/**
 * Structural edits over the authored step tree.
 *
 * Once splits exist, a campaign is no longer a flat array: a step lives either at the top level or
 * inside one lane of one split, arbitrarily deep. Every editor action — change params, reorder,
 * delete, add — therefore has to find the chain that owns the step rather than index into
 * `definition.steps`.
 *
 * All of that is here, pure and recursive, so the editor page stays a rendering of state and the
 * rules are testable without React. Each function returns a new tree and never mutates its input.
 */
/** Where a step sits: which chain owns it, and where in that chain. */
export type StepLocation = {
    step: CampaignStep;
    index: number;
    siblingCount: number;
    /** The lane that owns it, or `null` for the top-level chain. */
    lane: {
        splitId: string;
        laneKey: string;
    } | null;
};
const MAX_DEPTH = MAX_LANE_DEPTH;
/** A fresh step id. Content-free on purpose: the id is an identity, not a label. */
export function newStepId(): string {
    return `step-${Math.random().toString(36).slice(2, 10)}`;
}
export type InsertTarget = {
    /** The lane to insert into, or `null` for the top-level chain. */
    lane: StepLocation['lane'];
    /** Insert immediately after this step. `null` inserts at the start of the chain. */
    afterStepId: string | null;
};
function isSplit(step: CampaignStep): boolean {
    return step.type === SPLIT_STEP_TYPE;
}
export function locateStep(steps: CampaignStep[], stepId: string, lane: StepLocation['lane'] = null, depth = 0): StepLocation | null {
    if (depth > MAX_DEPTH)
        return null;
    for (let index = 0; index < steps.length; index += 1) {
        const step = steps[index];
        if (step.id === stepId)
            return { step, index, siblingCount: steps.length, lane };
        if (!isForkStep(step))
            continue;
        for (const chain of readChildChains(step)) {
            const found = locateStep(chain.steps, stepId, { splitId: step.id, laneKey: chain.key }, depth + 1);
            if (found)
                return found;
        }
    }
    return null;
}
/**
 * Rewrites every chain in the tree with `transform`, bottom-up.
 *
 * One traversal behind params changes, reordering and deletion: they differ only in what they do to
 * the chain that contains the step, so each is a two-line caller instead of its own recursion.
 */
function mapChains(steps: CampaignStep[], transform: (chain: CampaignStep[]) => CampaignStep[], depth = 0): CampaignStep[] {
    if (depth > MAX_DEPTH)
        return steps;
    const descended = steps.map((step) => {
        if (!isForkStep(step))
            return step;
        const chains = readChildChains(step).map((chain) => ({
            ...chain,
            steps: mapChains(chain.steps, transform, depth + 1),
        }));
        return writeChildChains(step, chains);
    });
    return transform(descended);
}
export function updateStepParams(steps: CampaignStep[], stepId: string, params: Record<string, unknown>): CampaignStep[] {
    return mapChains(steps, (chain) => chain.map((step) => (step.id === stepId ? { ...step, params } : step)));
}
export function removeStep(steps: CampaignStep[], stepId: string): CampaignStep[] {
    return mapChains(steps, (chain) => chain.filter((step) => step.id !== stepId));
}
/** Every id a branching step owns, including itself. */
export function subtreeIds(step: CampaignStep, depth = 0): string[] {
    if (depth > MAX_DEPTH)
        return [step.id];
    const ids = [step.id];
    if (!isForkStep(step))
        return ids;
    for (const chain of readChildChains(step)) {
        for (const child of chain.steps)
            ids.push(...subtreeIds(child, depth + 1));
    }
    return ids;
}
/**
 * A branching step cannot be dropped inside its own subtree.
 *
 * A linear step can move into any lane. Dropping an `if_else` into its own Yes branch would
 * make the tree a cycle, which the executor would walk until the depth cap and then drop.
 */
export function canPlaceStep(steps: CampaignStep[], stepId: string, targetLane: StepLocation['lane']): boolean {
    const located = locateStep(steps, stepId);
    if (!located)
        return false;
    if (!targetLane || !isForkStep(located.step))
        return true;
    return !subtreeIds(located.step).includes(targetLane.splitId);
}
/** Removes a step and inserts it at `target`. Refuses a drop into that step's own subtree. */
export function relocateStep(steps: CampaignStep[], stepId: string, target: InsertTarget): CampaignStep[] {
    if (target.afterStepId === stepId)
        return steps;
    if (!canPlaceStep(steps, stepId, target.lane))
        return steps;
    const located = locateStep(steps, stepId);
    if (!located)
        return steps;
    return insertStepAt(removeStep(steps, stepId), located.step, target);
}
/** Moves a step within its own chain. A step never moves between lanes by accident. */
export function moveStep(steps: CampaignStep[], stepId: string, delta: -1 | 1): CampaignStep[] {
    return mapChains(steps, (chain) => {
        const index = chain.findIndex((step) => step.id === stepId);
        const target = index + delta;
        if (index < 0 || target < 0 || target >= chain.length)
            return chain;
        const next = [...chain];
        const [moved] = next.splice(index, 1);
        next.splice(target, 0, moved);
        return next;
    });
}
/** Appends a step to the end of the top-level chain, or of one lane. */
export function appendStep(steps: CampaignStep[], step: CampaignStep, lane: StepLocation['lane'] = null): CampaignStep[] {
    if (!lane)
        return [...steps, step];
    return mapChains(steps, (chain) => chain.map((candidate) => {
        if (candidate.id !== lane.splitId || !isForkStep(candidate))
            return candidate;
        const chains = readChildChains(candidate).map((chain) => (chain.key === lane.laneKey ? { ...chain, steps: [...chain.steps, step] } : chain));
        return writeChildChains(candidate, chains);
    }));
}
function mapVariants(steps: CampaignStep[], splitId: string, transform: (variants: SplitVariant[]) => SplitVariant[]): CampaignStep[] {
    return mapChains(steps, (chain) => chain.map((step) => (step.id === splitId && isSplit(step) ? writeVariants(step, transform(readVariants(step))) : step)));
}
/** Adds a lane, naming it after the first free letter so two lanes never share a key. */
export function addVariant(steps: CampaignStep[], splitId: string): CampaignStep[] {
    return mapVariants(steps, splitId, (variants) => {
        const used = new Set(variants.map((variant) => variant.key));
        let key = '';
        for (let offset = 0; offset < 26 && !key; offset += 1) {
            const candidate = String.fromCharCode(97 + offset);
            if (!used.has(candidate))
                key = candidate;
        }
        if (!key)
            key = `v${variants.length + 1}`;
        return [...variants, { key, weight: 1, steps: [] }];
    });
}
export function updateVariant(steps: CampaignStep[], splitId: string, laneKey: string, patch: {
    key?: string;
    weight?: number;
    label?: string | null;
}): CampaignStep[] {
    return mapVariants(steps, splitId, (variants) => {
        // The key and the weight are what make a lane exist at all: `readVariants` drops a lane with an
        // empty key or a non-positive weight, so accepting either from an input mid-edit would delete the
        // lane the author is editing, together with the steps inside it.
        if (patch.key !== undefined && !patch.key.trim())
            return variants;
        if (patch.key !== undefined && variants.some((variant) => variant.key === patch.key && variant.key !== laneKey)) {
            return variants;
        }
        if (patch.weight !== undefined && (!Number.isFinite(patch.weight) || patch.weight <= 0))
            return variants;
        return variants.map((variant) => {
            if (variant.key !== laneKey)
                return variant;
            const next: SplitVariant = { ...variant };
            if (patch.key !== undefined)
                next.key = patch.key;
            if (patch.weight !== undefined)
                next.weight = patch.weight;
            if (patch.label !== undefined) {
                const label = typeof patch.label === 'string' ? patch.label.trim().slice(0, 60) : '';
                if (label)
                    next.label = label;
                else
                    delete next.label;
            }
            return next;
        });
    });
}
function lanesMatch(left: StepLocation['lane'], right: StepLocation['lane']): boolean {
    if (left === null || right === null)
        return left === right;
    return left.splitId === right.splitId && left.laneKey === right.laneKey;
}
/**
 * Inserts a step at one exact place in the tree.
 *
 * The canvas `+` on an edge names that place: which chain, and which step it follows. Inserting by
 * appending would put the new step at the end of the lane no matter which edge was clicked.
 */
export function insertStepAt(steps: CampaignStep[], step: CampaignStep, target: InsertTarget): CampaignStep[] {
    const visit = (chain: CampaignStep[], lane: StepLocation['lane'], depth: number): CampaignStep[] => {
        if (depth > MAX_DEPTH)
            return chain;
        const descended = chain.map((candidate) => {
            if (!isForkStep(candidate))
                return candidate;
            const chains = readChildChains(candidate).map((child) => ({
                ...child,
                steps: visit(child.steps, { splitId: candidate.id, laneKey: child.key }, depth + 1),
            }));
            return writeChildChains(candidate, chains);
        });
        if (!lanesMatch(lane, target.lane))
            return descended;
        if (!target.afterStepId)
            return [step, ...descended];
        const index = descended.findIndex((candidate) => candidate.id === target.afterStepId);
        if (index < 0)
            return descended;
        const next = descended.slice();
        next.splice(index + 1, 0, step);
        return next;
    };
    return visit(steps, null, 0);
}
function cloneStep(step: CampaignStep, ids: () => string): CampaignStep {
    // The copy's own id first, so the id handed back to the editor is the step the author duplicated
    // and not a step buried inside one of its lanes.
    const id = ids();
    if (!isForkStep(step))
        return { id, type: step.type, params: { ...step.params } };
    const chains = readChildChains(step).map((chain) => ({
        ...chain,
        steps: chain.steps.map((nested) => cloneStep(nested, ids)),
    }));
    return writeChildChains({ id, type: step.type, params: { ...step.params } }, chains);
}
/**
 * A deep copy of one step, placed immediately after the original in the same chain.
 *
 * A split copies every step inside every lane, each with a new id — two steps that share an id are
 * one step to the executor, and the copy would then be invisible or, worse, the same node twice.
 */
export function duplicateStep(steps: CampaignStep[], stepId: string, ids: () => string = newStepId): {
    steps: CampaignStep[];
    copyId: string | null;
} {
    const located = locateStep(steps, stepId);
    if (!located)
        return { steps, copyId: null };
    const copy = cloneStep(located.step, ids);
    return {
        copyId: copy.id,
        steps: insertStepAt(steps, copy, { lane: located.lane, afterStepId: stepId }),
    };
}
/** Removes a lane and everything authored inside it. */
export function removeVariant(steps: CampaignStep[], splitId: string, laneKey: string): CampaignStep[] {
    return mapVariants(steps, splitId, (variants) => variants.filter((variant) => variant.key !== laneKey));
}
/** Every step id in the tree, which is what the canvas prunes stale node positions against. */
export function collectStepIds(steps: CampaignStep[], depth = 0): string[] {
    if (depth > MAX_DEPTH)
        return [];
    const ids: string[] = [];
    for (const step of steps) {
        ids.push(step.id);
        if (!isForkStep(step))
            continue;
        for (const chain of readChildChains(step))
            ids.push(...collectStepIds(chain.steps, depth + 1));
    }
    return ids;
}
