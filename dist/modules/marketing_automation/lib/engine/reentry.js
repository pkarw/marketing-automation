export function resolveReentryPolicy(policy, fallback) {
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
