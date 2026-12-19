export function pointsForOrder(paidAmount, rule, multiplier) {
    if (!rule.enabled || rule.kind !== 'order')
        return 0;
    const unit = rule.unitAmount && rule.unitAmount > 0 ? rule.unitAmount : 1;
    const per = rule.pointsPerUnit ?? 0;
    if (paidAmount <= 0 || per <= 0)
        return 0;
    return Math.floor((paidAmount / unit) * per * multiplier);
}
export function clawbackPoints(originalPoints, originalPaid, remainingPaid) {
    if (originalPoints <= 0 || originalPaid <= 0)
        return 0;
    if (remainingPaid <= 0)
        return originalPoints;
    const kept = Math.floor(originalPoints * (remainingPaid / originalPaid));
    return Math.max(0, originalPoints - kept);
}
export function resolveTier(spendOrPoints, tiers) {
    const ordered = [...tiers].sort((a, b) => a.threshold - b.threshold);
    let current = ordered[0] ?? null;
    for (const tier of ordered) {
        if (spendOrPoints >= tier.threshold)
            current = tier;
    }
    return current;
}
export function nextTier(currentKey, tiers) {
    const ordered = [...tiers].sort((a, b) => a.threshold - b.threshold);
    const index = ordered.findIndex((tier) => tier.key === currentKey);
    if (index < 0)
        return ordered[0] ?? null;
    return ordered[index + 1] ?? null;
}
export function approachingNextTier(progress, currentKey, tiers) {
    const next = nextTier(currentKey, tiers);
    if (!next || next.threshold <= 0)
        return false;
    return progress / next.threshold >= 0.8 && progress < next.threshold;
}
export function decideTierChange(input) {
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
function rank(key) {
    if (key === 'gold')
        return 3;
    if (key === 'silver')
        return 2;
    return 1;
}
export function isSelfReferral(input) {
    if (input.referrerId && input.referredId && input.referrerId === input.referredId)
        return true;
    const a = (input.referrerEmail ?? '').trim().toLowerCase();
    const b = (input.referredEmail ?? '').trim().toLowerCase();
    return Boolean(a && b && a === b);
}
export function referralRewardDue(input) {
    if (input.cancelled)
        return false;
    if (input.paidAmount < input.minOrder)
        return false;
    if (input.holdUntil && input.holdUntil.getTime() > input.now.getTime())
        return false;
    return true;
}
export function partialReturnKeepsReferral(remainingPaid, minOrder) {
    return remainingPaid >= minOrder;
}
