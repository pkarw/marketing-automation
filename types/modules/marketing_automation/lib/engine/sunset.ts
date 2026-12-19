/**
 * Smart Sunset inactivity rules.
 *
 * Apple Mail Privacy Protection opens that arrive within two seconds of delivery
 * are ignored when the policy asks for it. A click or a purchase always counts.
 */
export const DEFAULT_SUNSET = {
    enabled: false,
    inactiveDays: 120,
    minCampaigns: 6,
    ignoreAppleMpp: true,
    excludeRecentBuyersDays: 180,
    excludeVip: true,
    excludeOpenDeal: true,
    winbackDays: 14,
    afterWinback: 'suppress' as const,
};
export const APPLE_MPP_OPEN_MS = 2000;
export type SunsetPolicy = typeof DEFAULT_SUNSET & {
    winbackCampaignId?: string | null;
};
export function isAppleMppOpen(input: {
    deliveredAt: Date | null;
    openedAt: Date | null;
}): boolean {
    if (!input.deliveredAt || !input.openedAt)
        return false;
    const delta = input.openedAt.getTime() - input.deliveredAt.getTime();
    return delta >= 0 && delta < APPLE_MPP_OPEN_MS;
}
export function contactIsInactive(input: {
    lastClickAt: Date | null;
    lastPurchaseAt: Date | null;
    lastOpenAt: Date | null;
    lastOpenWasMpp: boolean;
    campaignsSent: number;
    now: Date;
    policy: Pick<SunsetPolicy, 'inactiveDays' | 'minCampaigns' | 'ignoreAppleMpp'>;
}): boolean {
    if (input.campaignsSent < input.policy.minCampaigns)
        return false;
    const cutoff = input.now.getTime() - input.policy.inactiveDays * 86400000;
    if (input.lastClickAt && input.lastClickAt.getTime() >= cutoff)
        return false;
    if (input.lastPurchaseAt && input.lastPurchaseAt.getTime() >= cutoff)
        return false;
    if (input.lastOpenAt && input.lastOpenAt.getTime() >= cutoff) {
        if (!(input.policy.ignoreAppleMpp && input.lastOpenWasMpp))
            return false;
    }
    return true;
}
export function sunsetExempt(input: {
    lastPurchaseAt: Date | null;
    vip: boolean;
    openDeal: boolean;
    now: Date;
    policy: Pick<SunsetPolicy, 'excludeRecentBuyersDays' | 'excludeVip' | 'excludeOpenDeal'>;
}): boolean {
    if (input.policy.excludeVip && input.vip)
        return true;
    if (input.policy.excludeOpenDeal && input.openDeal)
        return true;
    if (input.lastPurchaseAt) {
        const cutoff = input.now.getTime() - input.policy.excludeRecentBuyersDays * 86400000;
        if (input.lastPurchaseAt.getTime() >= cutoff)
            return true;
    }
    return false;
}
