export const DEFAULT_FATIGUE_POLICY = {
    enabled: false,
    max24h: 2,
    max7d: 5,
    max30d: null,
    channelCaps: {},
    allowHighPriorityOverflow: false,
    onLimit: 'defer_until_slot',
    maxDeferHours: 48,
};
export function isTransactionalPriority(priority) {
    return priority === 'transactional';
}
export function channelCapExceeded(channel, counts, policy) {
    const cap = policy.channelCaps[channel];
    if (cap == null || cap <= 0)
        return false;
    return (counts.channel7d[channel] ?? 0) >= cap;
}
export function windowExceeded(counts, policy, priority) {
    const overflow = policy.allowHighPriorityOverflow && priority === 'high' ? 1 : 0;
    if (policy.max24h > 0 && counts.last24h >= policy.max24h + overflow)
        return 'limit_24h';
    if (policy.max7d > 0 && counts.last7d >= policy.max7d)
        return 'limit_7d';
    if (policy.max30d != null && policy.max30d > 0 && counts.last30d >= policy.max30d)
        return 'limit_30d';
    return null;
}
export function evaluateFatigue(input) {
    if (isTransactionalPriority(input.priority)) {
        return { action: 'allow', reason: 'transactional_or_doi', deferHours: null };
    }
    if (input.snoozed) {
        return { action: 'skip', reason: 'customer_snooze', deferHours: null };
    }
    if (input.preferenceMaxPerWeek != null && input.preferenceMaxPerWeek > 0 && input.counts.last7d >= input.preferenceMaxPerWeek) {
        return decideLimit(input.policy, 'preference_cap');
    }
    if (!input.policy?.enabled) {
        return { action: 'allow', reason: 'policy_off', deferHours: null };
    }
    if (channelCapExceeded(input.channel, input.counts, input.policy)) {
        return decideLimit(input.policy, `channel_${input.channel}`);
    }
    const window = windowExceeded(input.counts, input.policy, input.priority);
    if (window)
        return decideLimit(input.policy, window);
    return { action: 'allow', reason: 'within_budget', deferHours: null };
}
function decideLimit(policy, reason) {
    if (!policy || policy.onLimit === 'skip') {
        return { action: 'skip', reason, deferHours: null };
    }
    return { action: 'defer', reason, deferHours: Math.max(1, policy.maxDeferHours) };
}
export function nextFatigueSlot(now, deferHours, jitterMinutes) {
    const jitter = Math.max(0, Math.min(15, jitterMinutes));
    return new Date(now.getTime() + deferHours * 3600000 + jitter * 60000);
}
export function validateChannelCaps(policy) {
    for (const [channel, cap] of Object.entries(policy.channelCaps)) {
        if (typeof cap === 'number' && policy.max7d > 0 && cap > policy.max7d) {
            return channel;
        }
    }
    return null;
}
export function inferPriority(input) {
    if (input.transactional)
        return 'transactional';
    if (input.loyalty)
        return 'high';
    if (input.retention)
        return 'high';
    return 'low';
}
