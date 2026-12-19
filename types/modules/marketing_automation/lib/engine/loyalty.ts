/**
 * Loyalty points, VIP tiers and referral anti-fraud. Pure.
 */
export type EarnRule = {
    kind: 'order' | 'account' | 'quiz' | 'birthday' | 'review';
    enabled: boolean;
    pointsPerUnit?: number;
    unitAmount?: number;
    flatPoints?: number;
    pendingDays?: number;
};
export type LoyaltyTier = {
    key: string;
    threshold: number;
    multiplier: number;
    customerGroupId: string | null;
};
export function pointsForOrder(paidAmount: number, rule: EarnRule, multiplier: number): number {
    if (!rule.enabled || rule.kind !== 'order')
        return 0;
    const unit = rule.unitAmount && rule.unitAmount > 0 ? rule.unitAmount : 1;
    const per = rule.pointsPerUnit ?? 0;
    if (paidAmount <= 0 || per <= 0)
        return 0;
    return Math.floor((paidAmount / unit) * per * multiplier);
}
export function clawbackPoints(originalPoints: number, originalPaid: number, remainingPaid: number): number {
    if (originalPoints <= 0 || originalPaid <= 0)
        return 0;
    if (remainingPaid <= 0)
        return originalPoints;
    const kept = Math.floor(originalPoints * (remainingPaid / originalPaid));
    return Math.max(0, originalPoints - kept);
}
export function resolveTier(spendOrPoints: number, tiers: LoyaltyTier[]): LoyaltyTier | null {
    const ordered = [...tiers].sort((a, b) => a.threshold - b.threshold);
    let current: LoyaltyTier | null = ordered[0] ?? null;
    for (const tier of ordered) {
        if (spendOrPoints >= tier.threshold)
            current = tier;
    }
    return current;
}
export function nextTier(currentKey: string, tiers: LoyaltyTier[]): LoyaltyTier | null {
    const ordered = [...tiers].sort((a, b) => a.threshold - b.threshold);
    const index = ordered.findIndex((tier) => tier.key === currentKey);
    if (index < 0)
        return ordered[0] ?? null;
    return ordered[index + 1] ?? null;
}
export function approachingNextTier(progress: number, currentKey: string, tiers: LoyaltyTier[]): boolean {
    const next = nextTier(currentKey, tiers);
    if (!next || next.threshold <= 0)
        return false;
    return progress / next.threshold >= 0.8 && progress < next.threshold;
}
export type TierChangeDecision = {
    nextKey: string;
    locked: boolean;
    atRisk: boolean;
    graceUntil: Date | null;
};
export function decideTierChange(input: {
    currentKey: string;
    proposedKey: string;
    lockedManual: boolean;
    protectManual: boolean;
    gracePeriodDays: number;
    now: Date;
    atRiskUntil: Date | null;
}): TierChangeDecision {
    if (input.proposedKey === input.currentKey) {
        return { nextKey: input.currentKey, locked: input.lockedManual, atRisk: false, graceUntil: null };
    }
    const downgrade = input.proposedKey !== input.currentKey && input.lockedManual && input.protectManual;
    if (downgrade) {
        return { nextKey: input.currentKey, locked: true, atRisk: false, graceUntil: null };
    }
    const isDowngrade = rank(input.proposedKey) < rank(input.currentKey);
    if (isDowngrade) {
        if (input.atRiskUntil && input.atRiskUntil.getTime() > input.now.getTime()) {
            return { nextKey: input.currentKey, locked: input.lockedManual, atRisk: true, graceUntil: input.atRiskUntil };
        }
        if (!input.atRiskUntil) {
            const graceUntil = new Date(input.now.getTime() + input.gracePeriodDays * 86400000);
            return { nextKey: input.currentKey, locked: input.lockedManual, atRisk: true, graceUntil };
        }
    }
    return { nextKey: input.proposedKey, locked: input.lockedManual, atRisk: false, graceUntil: null };
}
function rank(key: string): number {
    if (key === 'gold')
        return 3;
    if (key === 'silver')
        return 2;
    return 1;
}
export function isSelfReferral(input: {
    referrerEmail?: string | null;
    referredEmail?: string | null;
    referrerId?: string | null;
    referredId?: string | null;
}): boolean {
    if (input.referrerId && input.referredId && input.referrerId === input.referredId)
        return true;
    const a = (input.referrerEmail ?? '').trim().toLowerCase();
    const b = (input.referredEmail ?? '').trim().toLowerCase();
    return Boolean(a && b && a === b);
}
export function referralRewardDue(input: {
    paidAmount: number;
    minOrder: number;
    holdUntil: Date | null;
    now: Date;
    cancelled: boolean;
}): boolean {
    if (input.cancelled)
        return false;
    if (input.paidAmount < input.minOrder)
        return false;
    if (input.holdUntil && input.holdUntil.getTime() > input.now.getTime())
        return false;
    return true;
}
export function partialReturnKeepsReferral(remainingPaid: number, minOrder: number): boolean {
    return remainingPaid >= minOrder;
}
