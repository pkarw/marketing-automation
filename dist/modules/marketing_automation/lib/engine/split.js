import { createHash } from "node:crypto";
export const MAX_SPLIT_NESTING = 5;
/**
 * Returns only reachable variants: non-empty trimmed key and positive finite weight.
 */
export function readVariants(step) {
    if (step.type !== 'split' || !Array.isArray(step.params.variants))
        return [];
    const result = [];
    const seen = new Set();
    for (const raw of step.params.variants) {
        if (!raw || typeof raw !== 'object')
            continue;
        const candidate = raw;
        const key = typeof candidate.key === 'string' ? candidate.key.trim() : '';
        const weight = typeof candidate.weight === 'number' ? candidate.weight : Number(candidate.weight);
        if (!key || seen.has(key) || !Number.isFinite(weight) || weight <= 0)
            continue;
        seen.add(key);
        result.push({
            key,
            label: typeof candidate.label === 'string' ? candidate.label : undefined,
            weight,
            steps: Array.isArray(candidate.steps) ? candidate.steps : [],
        });
    }
    return result;
}
/**
 * Deterministic uniform value in [0, 1) derived from `(stepId, subjectId)`.
 */
export function hashSplitUnit(stepId, subjectId) {
    const digest = createHash('sha256').update(`${stepId}:${subjectId}`).digest();
    const uint32 = digest.readUInt32BE(0);
    return uint32 / 0x100000000;
}
/**
 * Picks a variant lane deterministically by cumulative weights over the hash.
 */
export function pickVariant(stepId, subjectId, variants, recordedKey) {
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
/**
 * Flattens a campaign step tree into a linear executable list for one subject,
 * replacing `split` nodes in-place with the chosen lane's steps.
 *
 * Nesting is capped at `MAX_SPLIT_NESTING` (5) to prevent runaway recursion on
 * malformed or hand-edited definitions.
 */
export function flattenSteps(steps, subjectId, recordedChoices, depth = 0) {
    const flattened = [];
    const variantChoices = { ...(recordedChoices ?? {}) };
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
