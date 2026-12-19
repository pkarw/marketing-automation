/**
 * Deterministic Global / campaign holdout assignment.
 *
 * The bucket is a hash of tenant + holdout + subject, never a random draw. A contact who was
 * treated on Monday must still be treated on Friday, or the lift comparison is measuring two
 * different populations. The same FNV-1a fold the A/B split already uses keeps this file free
 * of `node:crypto` so a test, a worker and a preview agree.
 */
import { isTransactionalPurpose } from "./service-guard.js";
export type HoldoutBucket = 'treated' | 'holdout';
export const HOLDOUT_PERCENT_MIN = 5;
export const HOLDOUT_PERCENT_MAX = 20;
export const HOLDOUT_PERCENT_DEFAULT = 10;
export const HOLDOUT_SUPPRESSION_REASON = 'holdout';
function hash32(value: string): number {
    let hash = 0x811c9dc5;
    for (let index = 0; index < value.length; index += 1) {
        hash ^= value.charCodeAt(index);
        hash = Math.imul(hash, 0x01000193) >>> 0;
    }
    return hash >>> 0;
}
export function clampHoldoutPercent(value: number): number {
    if (!Number.isFinite(value))
        return HOLDOUT_PERCENT_DEFAULT;
    return Math.min(HOLDOUT_PERCENT_MAX, Math.max(HOLDOUT_PERCENT_MIN, Math.round(value)));
}
/**
 * The 0–9999 slot this subject occupies for this experiment.
 *
 * Ten thousand slots rather than 100 so a 5% holdout is 500 slots, not a rounding fight over
 * whether 5.4% of a small list is 5 or 6 people.
 */
export function holdoutSlot(tenantId: string, holdoutId: string, subjectId: string): number {
    return hash32(`${tenantId}:${holdoutId}:${subjectId}`) % 10000;
}
export function assignHoldoutBucket(tenantId: string, holdoutId: string, subjectId: string, holdoutPercent: number): HoldoutBucket {
    const percent = clampHoldoutPercent(holdoutPercent);
    return holdoutSlot(tenantId, holdoutId, subjectId) < percent * 100 ? 'holdout' : 'treated';
}
/**
 * Whether this send is allowed to be held out.
 *
 * Transactional, DOI and service mail always go out. The holdout exists to measure promotional
 * lift; blocking an order confirmation would make the experiment a support incident.
 */
export function holdoutAppliesToPurpose(purpose: string | null | undefined): boolean {
    return !isTransactionalPurpose(purpose);
}
export function shouldSuppressForHoldout(input: {
    purpose?: string | null;
    bucket: HoldoutBucket | null;
}): boolean {
    if (!holdoutAppliesToPurpose(input.purpose))
        return false;
    return input.bucket === 'holdout';
}
