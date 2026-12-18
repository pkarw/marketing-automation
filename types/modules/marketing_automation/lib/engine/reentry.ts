/**
 * Campaign-level re-entry, resolved onto the policy the dispatcher already enforces.
 *
 * Absent means "keep what the trigger already said": an event enrols every time, a sweep enrols
 * once or after its own cooldown. Setting it is an override, not a second implementation.
 */
export type EngineReentryPolicy = {
    kind: 'unlimited';
} | {
    kind: 'once';
} | {
    kind: 'cooldown';
    afterDays: number;
};
export type CampaignReentry = {
    mode: 'once' | 'after_cooldown' | 'always';
    reentryAfterDays?: number | null;
};
export function resolveReentryPolicy(policy: CampaignReentry | null | undefined, fallback: EngineReentryPolicy): EngineReentryPolicy {
    if (!policy)
        return fallback;
    if (policy.mode === 'always')
        return { kind: 'unlimited' };
    if (policy.mode === 'once')
        return { kind: 'once' };
    const days = policy.reentryAfterDays;
    if (typeof days === 'number' && Number.isFinite(days) && days > 0)
        return { kind: 'cooldown', afterDays: days };
    return { kind: 'once' };
}
