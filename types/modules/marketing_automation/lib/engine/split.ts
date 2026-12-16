import { createHash } from "node:crypto";
import type { CampaignStep, SplitVariant } from "./types.js";
export const MAX_SPLIT_NESTING = 5;
/**
 * Returns only reachable variants: non-empty trimmed key and positive finite weight.
 */
export function readVariants(step: CampaignStep): SplitVariant[] {
    if (step.type !== 'split' || !Array.isArray(step.params.variants))
        return [];
    const result: SplitVariant[] = [];
    const seen = new Set<string>();
    for (const raw of step.params.variants) {
        if (!raw || typeof raw !== 'object')
            continue;
        const candidate = raw as Record<string, unknown>;
        const key = typeof candidate.key === 'string' ? candidate.key.trim() : '';
        const weight = typeof candidate.weight === 'number' ? candidate.weight : Number(candidate.weight);
        if (!key || seen.has(key) || !Number.isFinite(weight) || weight <= 0)
            continue;
        seen.add(key);
        result.push({
            key,
            label: typeof candidate.label === 'string' ? candidate.label : undefined,
            weight,
            steps: Array.isArray(candidate.steps) ? (candidate.steps as CampaignStep[]) : [],
        });
    }
    return result;
}
/**
 * Deterministic uniform value in [0, 1) derived from `(stepId, subjectId)`.
 */
export function hashSplitUnit(stepId: string, subjectId: string): number {
    const digest = createHash('sha256').update(`${stepId}:${subjectId}`).digest();
    const uint32 = digest.readUInt32BE(0);
    return uint32 / 0x100000000;
}
/**
 * Picks a variant lane deterministically by cumulative weights over the hash.
 */
export function pickVariant(stepId: string, subjectId: string, variants: SplitVariant[], recordedKey?: string): SplitVariant | null {
    if (variants.length === 0)
        return null;
    if (recordedKey) {
        const recorded = variants.find((variant) => variant.key === recordedKey);
        if (recorded)
            return recorded;
    }
    const totalWeight = variants.reduce((sum, variant) => sum + variant.weight, 0);
    if (totalWeight <= 0)
        return null;
    const target = hashSplitUnit(stepId, subjectId) * totalWeight;
    let cursor = 0;
    for (const variant of variants) {
        cursor += variant.weight;
        if (target < cursor)
            return variant;
    }
    return variants[variants.length - 1];
}
export type FlattenedJourney = {
    steps: CampaignStep[];
    variantChoices: Record<string, string>;
};
/**
 * Flattens a campaign step tree into a linear executable list for one subject,
 * replacing `split` nodes in-place with the chosen lane's steps.
 *
 * Nesting is capped at `MAX_SPLIT_NESTING` (5) to prevent runaway recursion on
 * malformed or hand-edited definitions.
 */
export function flattenSteps(steps: CampaignStep[], subjectId: string, recordedChoices?: Record<string, string> | null, depth = 0): FlattenedJourney {
    const flattened: CampaignStep[] = [];
    const variantChoices: Record<string, string> = { ...(recordedChoices ?? {}) };
    for (const step of steps) {
        if (step.type !== 'split') {
            flattened.push(step);
            continue;
        }
        if (depth >= MAX_SPLIT_NESTING) {
            continue;
        }
        const variants = readVariants(step);
        const chosen = pickVariant(step.id, subjectId, variants, variantChoices[step.id]);
        if (!chosen)
            continue;
        variantChoices[step.id] = chosen.key;
        const nested = flattenSteps(chosen.steps, subjectId, variantChoices, depth + 1);
        flattened.push(...nested.steps);
        Object.assign(variantChoices, nested.variantChoices);
    }
    return { steps: flattened, variantChoices };
}
