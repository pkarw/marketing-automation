/**
 * Cross-channel Fatigue Cap 2.0.
 *
 * Pure: counts and a policy in, a decision out. Transactional and DOI messages never
 * consume the marketing budget and are never delayed by it.
 */
export type FatigueChannel = 'email' | 'sms' | 'portal' | 'push';
export type FatiguePriority = 'transactional' | 'high' | 'normal' | 'low';
export type FatigueAction = 'allow' | 'defer' | 'skip';
export type FatiguePolicy = {
    enabled: boolean;
    max24h: number;
    max7d: number;
    max30d: number | null;
    channelCaps: Partial<Record<FatigueChannel, number>>;
    allowHighPriorityOverflow: boolean;
    onLimit: 'defer_until_slot' | 'skip';
    maxDeferHours: number;
};
export type FatigueCounts = {
    last24h: number;
    last7d: number;
    last30d: number;
    channel7d: Partial<Record<FatigueChannel, number>>;
};
export type FatigueDecision = {
    action: FatigueAction;
    reason: string;
    deferHours: number | null;
};
export const DEFAULT_FATIGUE_POLICY: FatiguePolicy = {
    enabled: false,
    max24h: 2,
    max7d: 5,
    max30d: null,
    channelCaps: {},
    allowHighPriorityOverflow: false,
    onLimit: 'defer_until_slot',
    maxDeferHours: 48,
};
export function isTransactionalPriority(priority: FatiguePriority): boolean {
    return priority === 'transactional';
}
export function channelCapExceeded(channel: FatigueChannel, counts: FatigueCounts, policy: FatiguePolicy): boolean {
    const cap = policy.channelCaps[channel];
    if (cap == null || cap <= 0)
        return false;
    return (counts.channel7d[channel] ?? 0) >= cap;
}
export function windowExceeded(counts: FatigueCounts, policy: FatiguePolicy, priority: FatiguePriority): string | null {
    const overflow = policy.allowHighPriorityOverflow && priority === 'high' ? 1 : 0;
    if (policy.max24h > 0 && counts.last24h >= policy.max24h + overflow)
        return 'limit_24h';
    if (policy.max7d > 0 && counts.last7d >= policy.max7d)
        return 'limit_7d';
    if (policy.max30d != null && policy.max30d > 0 && counts.last30d >= policy.max30d)
        return 'limit_30d';
    return null;
}
export function evaluateFatigue(input: {
    policy: FatiguePolicy | null;
    counts: FatigueCounts;
    channel: FatigueChannel;
    priority: FatiguePriority;
    preferenceMaxPerWeek?: number | null;
    snoozed?: boolean;
}): FatigueDecision {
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
function decideLimit(policy: FatiguePolicy | null, reason: string): FatigueDecision {
    if (!policy || policy.onLimit === 'skip') {
        return { action: 'skip', reason, deferHours: null };
    }
    return { action: 'defer', reason, deferHours: Math.max(1, policy.maxDeferHours) };
}
export function nextFatigueSlot(now: Date, deferHours: number, jitterMinutes: number): Date {
    const jitter = Math.max(0, Math.min(15, jitterMinutes));
    return new Date(now.getTime() + deferHours * 3600000 + jitter * 60000);
}
export function validateChannelCaps(policy: Pick<FatiguePolicy, 'max7d' | 'channelCaps'>): string | null {
    for (const [channel, cap] of Object.entries(policy.channelCaps)) {
        if (typeof cap === 'number' && policy.max7d > 0 && cap > policy.max7d) {
            return channel;
        }
    }
    return null;
}
export function inferPriority(input: {
    transactional?: boolean;
    loyalty?: boolean;
    retention?: boolean;
}): FatiguePriority {
    if (input.transactional)
        return 'transactional';
    if (input.loyalty)
        return 'high';
    if (input.retention)
        return 'high';
    return 'low';
}
