import { MAX_LANE_DEPTH } from "./depth.js";
import type { CampaignStep } from "./types.js";
export const SPLIT_STEP_TYPE = 'split';
export type SplitVariant = {
    key: string;
    weight: number;
    steps: CampaignStep[];
    /**
     * What an author calls this lane. Optional, and never the identity.
     *
     * `key` stays the stable id the engine, the run log and the results table compare on. A label is
     * display copy ("10% off") and may be renamed without moving anybody between lanes.
     */
    label?: string;
};
/**
 * Deterministic 32-bit FNV-1a.
 *
 * Deliberately a few lines here rather than `node:crypto`: this module is part of the pure engine,
 * and the choice only needs to be stable and evenly spread, not cryptographic. Keeping it dependency
 * free also means the same function can run in a test, a worker and (later) a preview in the browser
 * and agree on the answer — which is the whole point.
 */
function hash32(value: string): number {
    let hash = 0x811c9dc5;
    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash >>> 0;
}
function isStepShape(value: unknown): value is CampaignStep {
    return typeof value === 'object' && value !== null
        && typeof (value as {
            id?: unknown;
        }).id === 'string'
        && typeof (value as {
            type?: unknown;
        }).type === 'string';
}
/**
 * Reads the lanes of a split step, dropping anything malformed.
 *
 * A lane with a non-positive weight is dropped rather than treated as zero-probability, because a
 * lane that can never be chosen is almost always a mistake in the definition and silently keeping it
 * would make the canvas show a branch that never runs.
 */
export function readVariants(step: CampaignStep): SplitVariant[] {
    const raw = step.params?.variants;
    if (!Array.isArray(raw))
        return [];
    const variants: SplitVariant[] = [];
    for (const candidate of raw) {
        if (typeof candidate !== 'object' || candidate === null)
            continue;
        const entry = candidate as {
            key?: unknown;
            weight?: unknown;
            steps?: unknown;
            label?: unknown;
        };
        if (typeof entry.key !== 'string' || !entry.key)
            continue;
        const weight = typeof entry.weight === 'number' ? entry.weight : Number(entry.weight);
        if (!Number.isFinite(weight) || weight <= 0)
            continue;
        const steps = Array.isArray(entry.steps) ? entry.steps.filter(isStepShape) : [];
        const label = typeof entry.label === 'string' ? entry.label.trim().slice(0, 60) : '';
        variants.push({ key: entry.key, weight, steps, ...(label ? { label } : {}) });
    }
    return variants;
}
/**
 * Picks a lane for one subject, stably.
 *
 * Stability is the whole requirement: a run that pauses on a wait inside a lane and resumes an hour
 * later MUST land in the same lane, or the customer would receive a mixture of both variants and the
 * test would measure nothing. Deriving the choice from the step id and the subject identity makes
 * that true by construction, with no stored state to migrate, lose, or disagree with itself.
 *
 * Weighted by cumulative ranges, so `[{a,3},{b,1}]` sends three quarters of subjects to `a`.
 */
export function selectVariant(step: CampaignStep, subjectKey: string): SplitVariant | null {
    const variants = readVariants(step);
    if (variants.length === 0)
        return null;
    const total = variants.reduce((sum, variant) => sum + variant.weight, 0);
    // The hash is folded into [0, 1) and scaled, rather than taken modulo the weight sum, so weights
    // do not have to be integers.
    const point = (hash32(`${step.id}:${subjectKey}`) / 0x100000000) * total;
    let cumulative = 0;
    for (const variant of variants) {
        cumulative += variant.weight;
        if (point < cumulative)
            return variant;
    }
    return variants[variants.length - 1];
}
/**
 * Resolves the authored tree into the linear chain this subject will actually walk.
 *
 * The executor and the planner stay index-based, which is what keeps `current_step_index` meaningful
 * and the schema unchanged: each run's index refers to its own flattening, and because the lane
 * choice is deterministic the same flattening is reproduced on every resume.
 *
 * A split contributes its chosen lane IN PLACE and the outer chain continues afterwards, so a split
 * is a detour rather than a terminus — which is what lets a campaign test one message and then carry
 * on with shared follow-up steps.
 */
function readStepList(value: unknown): CampaignStep[] {
    if (!Array.isArray(value))
        return [];
    return value.filter(isStepShape);
}
function forkLists(step: CampaignStep): CampaignStep[][] {
    if (step.type === 'if_else')
        return [readStepList(step.params?.yesSteps), readStepList(step.params?.noSteps)];
    if (step.type === 'wait_for_event')
        return [readStepList(step.params?.matchedSteps), readStepList(step.params?.timeoutSteps)];
    return [];
}
/** Choices already made for if/else and wait-for-event, keyed by step id. */
export type BranchResolutions = Record<string, string>;
function decidedChain(step: CampaignStep, resolutions: BranchResolutions | undefined): CampaignStep[] | undefined {
    if (step.type !== 'if_else' && step.type !== 'wait_for_event')
        return undefined;
    const choice = resolutions?.[step.id];
    if (!choice)
        return undefined;
    const key = step.type === 'if_else'
        ? (choice === 'yes' ? 'yesSteps' : choice === 'no' ? 'noSteps' : null)
        : (choice === 'matched' ? 'matchedSteps' : choice === 'timeout' ? 'timeoutSteps' : null);
    if (!key)
        return undefined;
    return readStepList(step.params?.[key]);
}
export function flattenSteps(steps: CampaignStep[], subjectKey: string, depth = 0, resolutions?: BranchResolutions): CampaignStep[] {
    // A definition can only nest as deep as an author made it, but a hand-edited or imported one could
    // be cyclic in spirit; the cap turns a pathological definition into a truncated campaign rather
    // than a stack overflow in a worker.
    if (depth > MAX_LANE_DEPTH)
        return [];
    const flattened: CampaignStep[] = [];
    for (const step of steps) {
        const decided = decidedChain(step, resolutions);
        if (decided) {
            flattened.push(...flattenSteps(decided, subjectKey, depth + 1, resolutions));
            continue;
        }
        if (step.type === 'if_else' || step.type === 'wait_for_event') {
            // Not decided yet. The executor evaluates it and records the choice before the next pass.
            flattened.push(step);
            continue;
        }
        if (step.type !== SPLIT_STEP_TYPE) {
            flattened.push(step);
            continue;
        }
        const variant = selectVariant(step, subjectKey);
        if (!variant)
            continue;
        flattened.push(...flattenSteps(variant.steps, subjectKey, depth + 1, resolutions));
    }
    return flattened;
}
/**
 * Where a parked run picks up, resolved by the step's own id rather than by its position.
 *
 * `current_step_index` indexes into whatever `flattenSteps` returns NOW, and that array is not stable.
 * The lane choice is derived from the step id and the subject, so it survives a resume — but the array
 * does not survive an EDIT. After `save_graph`, after an unattended A/B promotion (which replaces the
 * split with the winning lane's steps), or after a step is reordered or deleted, index 3 is a different
 * step than it was when the run parked. A subject parked in lane B then resumes into lane A's step at
 * the same position, which is the variant mixture this module's AGENTS.md forbids, and a reorder either
 * re-sends a step or skips one.
 *
 * Returns null when the step the run was waiting at is gone. That is deliberately NOT the same as
 * "resume at the old index": the run has nowhere correct to continue, and guessing a position is how a
 * customer receives the wrong message. The caller ends the run and says so.
 *
 * `stepId` is null for runs that parked before the id was recorded, and for those the index is all there
 * is — the old behaviour, confined to rows that predate the column.
 */
export function resolveResumeIndex(steps: CampaignStep[], stepId: string | null | undefined, fallbackIndex: number): number | null {
    if (!stepId)
        return fallbackIndex;
    const found = steps.findIndex((step) => step.id === stepId);
    return found === -1 ? null : found;
}
/** Which lane each split in a definition assigned this subject, for reporting. */
export function describeVariantChoices(steps: CampaignStep[], subjectKey: string): Record<string, string> {
    const choices: Record<string, string> = {};
    const walk = (list: CampaignStep[], depth: number) => {
        if (depth > MAX_LANE_DEPTH)
            return;
        for (const step of list) {
            if (step.type === SPLIT_STEP_TYPE) {
                const variant = selectVariant(step, subjectKey);
                if (!variant)
                    continue;
                choices[step.id] = variant.key;
                walk(variant.steps, depth + 1);
                continue;
            }
            for (const nested of forkLists(step))
                walk(nested, depth + 1);
        }
    };
    walk(steps, 0);
    return choices;
}
/** Writes lanes back onto a split step, leaving its other params untouched. */
export function writeVariants(step: CampaignStep, variants: SplitVariant[]): CampaignStep {
    return {
        ...step,
        params: {
            ...step.params,
            variants: variants.map((variant) => ({
                key: variant.key,
                weight: variant.weight,
                steps: variant.steps,
                // Omitted when blank. Writing `label: undefined` would still round-trip through jsonb as a
                // missing key, but an explicit empty string would then read back as "no name" forever and
                // fight the editor's placeholder.
                ...(variant.label ? { label: variant.label } : {}),
            })),
        },
    };
}
/**
 * A split with the two empty lanes its schema requires.
 *
 * A split created with no lanes would be rejected by the save validation the moment the author
 * pressed Save, so the palette hands them something already valid to fill in.
 */
export function makeSplitStep(id: string, keys: string[] = ['a', 'b']): CampaignStep {
    return { id, type: SPLIT_STEP_TYPE, params: { variants: keys.map((key) => ({ key, weight: 1, steps: [] })) } };
}
/** A lane, with every step id that belongs to it — including any nested split's steps. */
export type LaneDescriptor = {
    splitStepId: string;
    variant: string;
    stepIds: string[];
};
function collectStepIdsDeep(steps: CampaignStep[], depth = 0): string[] {
    if (depth > MAX_LANE_DEPTH)
        return [];
    const ids: string[] = [];
    for (const step of steps) {
        ids.push(step.id);
        if (step.type === SPLIT_STEP_TYPE) {
            for (const variant of readVariants(step))
                ids.push(...collectStepIdsDeep(variant.steps, depth + 1));
        }
        for (const nested of forkLists(step))
            ids.push(...collectStepIdsDeep(nested, depth + 1));
    }
    return ids;
}
/**
 * Every lane in a definition, with the steps that belong to it.
 *
 * Needed because a lane's RESULTS are the engagement its OWN steps produced. Counting every send of a
 * run that happened to walk the lane also counts the campaign's shared trunk messages, which makes two
 * lanes look identical where the trunk dominates — and lets a "minimum sample per lane" gate be
 * satisfied by a message neither lane sent.
 */
export function describeLanes(steps: CampaignStep[], depth = 0): LaneDescriptor[] {
    if (depth > MAX_LANE_DEPTH)
        return [];
    const lanes: LaneDescriptor[] = [];
    for (const step of steps) {
        if (step.type !== SPLIT_STEP_TYPE) {
            for (const nested of forkLists(step))
                lanes.push(...describeLanes(nested, depth + 1));
            continue;
        }
        for (const variant of readVariants(step)) {
            lanes.push({
                splitStepId: step.id,
                variant: variant.key,
                stepIds: collectStepIdsDeep(variant.steps, depth + 1),
            });
            lanes.push(...describeLanes(variant.steps, depth + 1));
        }
    }
    return lanes;
}
