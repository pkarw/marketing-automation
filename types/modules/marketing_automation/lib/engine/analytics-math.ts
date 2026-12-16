export type SplitLaneMetric = {
    variantKey: string;
    recipients: number;
    uniqueOpens: number;
    uniqueClicks: number;
    attributedRevenue?: number | null;
    currencyCode?: string | null;
    mixedCurrency?: boolean;
};
export type SplitWinnerMetric = 'clicks' | 'revenue';
export type SplitWinnerOptions = {
    metric?: SplitWinnerMetric;
    minSamplePerLane?: number;
};
export type SplitWinnerResult = {
    status: 'winner';
    variantKey: string;
    metric: SplitWinnerMetric;
    winnerRate: number;
    runnerUpRate: number;
} | {
    status: 'insufficient_sample';
    minSamplePerLane: number;
} | {
    status: 'tie';
} | {
    status: 'incomparable_currency';
    reason: string;
};
/**
 * Validates an NPS score strictly: integer 0..10.
 * Explicitly rejects null/undefined/boolean/empty-string so `Number(null) === 0`
 * can never record a missing answer as the worst possible complaint.
 */
export function isValidNpsScore(value: unknown): value is number {
    if (typeof value === 'number') {
        return Number.isInteger(value) && value >= 0 && value <= 10;
    }
    if (typeof value === 'string' && /^\d+$/.test(value.trim())) {
        const parsed = Number.parseInt(value.trim(), 10);
        return parsed >= 0 && parsed <= 10;
    }
    return false;
}
export function computeNpsSummary(scores: number[]): {
    responses: number;
    promoters: number;
    passives: number;
    detractors: number;
    nps: number | null;
} {
    const valid = scores.filter((score) => isValidNpsScore(score));
    if (valid.length === 0) {
        return { responses: 0, promoters: 0, passives: 0, detractors: 0, nps: null };
    }
    let promoters = 0;
    let passives = 0;
    let detractors = 0;
    for (const score of valid) {
        if (score >= 9)
            promoters += 1;
        else if (score >= 7)
            passives += 1;
        else
            detractors += 1;
    }
    const nps = Math.round(((promoters - detractors) / valid.length) * 100);
    return { responses: valid.length, promoters, passives, detractors, nps };
}
/**
 * Picks an A/B split winner strictly: refuses below min sample, refuses ties,
 * and refuses revenue comparisons across mixed or mismatched currencies.
 */
export function pickSplitWinner(lanes: SplitLaneMetric[], options: SplitWinnerOptions = {}): SplitWinnerResult {
    const metric: SplitWinnerMetric = options.metric ?? 'clicks';
    const minSample = options.minSamplePerLane ?? 30;
    if (lanes.length < 2) {
        return { status: 'insufficient_sample', minSamplePerLane: minSample };
    }
    for (const lane of lanes) {
        if (lane.recipients < minSample) {
            return { status: 'insufficient_sample', minSamplePerLane: minSample };
        }
    }
    if (metric === 'revenue') {
        const currencies = new Set<string>();
        for (const lane of lanes) {
            if (lane.mixedCurrency) {
                return { status: 'incomparable_currency', reason: 'mixed_currency_in_lane' };
            }
            if (lane.attributedRevenue === null || lane.attributedRevenue === undefined || !lane.currencyCode) {
                return { status: 'incomparable_currency', reason: 'missing_revenue_currency' };
            }
            currencies.add(lane.currencyCode);
        }
        if (currencies.size > 1) {
            return { status: 'incomparable_currency', reason: 'multiple_currencies_across_lanes' };
        }
    }
    const scored = lanes.map((lane) => ({
        variantKey: lane.variantKey,
        rate: metric === 'revenue'
            ? (lane.attributedRevenue ?? 0) / lane.recipients
            : lane.uniqueClicks / lane.recipients,
    }));
    scored.sort((a, b) => b.rate - a.rate);
    if (scored[0].rate === scored[1].rate) {
        return { status: 'tie' };
    }
    return {
        status: 'winner',
        variantKey: scored[0].variantKey,
        metric,
        winnerRate: scored[0].rate,
        runnerUpRate: scored[1].rate,
    };
}
export function decideAutoWinner(lanes: SplitLaneMetric[], options: SplitWinnerOptions & {
    minRelativeMargin?: number;
} = {}): {
    shouldPromote: boolean;
    winnerKey?: string;
    relativeMargin?: number;
    reason: string;
} {
    const minRelativeMargin = options.minRelativeMargin ?? 0.1;
    const picked = pickSplitWinner(lanes, options);
    if (picked.status !== 'winner') {
        return { shouldPromote: false, reason: picked.status };
    }
    const margin = picked.runnerUpRate === 0
        ? picked.winnerRate > 0
            ? Infinity
            : 0
        : (picked.winnerRate - picked.runnerUpRate) / picked.runnerUpRate;
    if (margin < minRelativeMargin) {
        return {
            shouldPromote: false,
            winnerKey: picked.variantKey,
            relativeMargin: margin,
            reason: 'margin_below_threshold',
        };
    }
    return {
        shouldPromote: true,
        winnerKey: picked.variantKey,
        relativeMargin: margin,
        reason: 'winner_promoted',
    };
}
export type AttributionTouch = {
    campaignId: string;
    subjectEntityId: string;
    clickedAt: Date;
};
export type AttributionOrder = {
    orderId: string;
    subjectEntityId: string;
    placedAt: Date;
    totalGross: number;
    currencyCode: string;
};
export type CampaignAttributionRow = {
    campaignId: string;
    currencyCode: string;
    attributedRevenue: number;
    attributedOrders: number;
};
/**
 * Linear multi-touch attribution per currency:
 * - Multiple clicks from the same campaign before one order count as ONE touch.
 * - Order total is split EQUALLY across all distinct campaigns touched in the lookback window.
 * - Optional `filterCampaignId` is applied AFTER the split so other touches stay accounted for.
 */
export function computeLinearAttribution(touches: AttributionTouch[], orders: AttributionOrder[], options: {
    windowDays?: number;
    filterCampaignId?: string;
} = {}): CampaignAttributionRow[] {
    const windowMs = (options.windowDays ?? 14) * 24 * 60 * 60 * 1000;
    const totals = new Map<string, CampaignAttributionRow>();
    const touchesBySubject = new Map<string, AttributionTouch[]>();
    for (const touch of touches) {
        const list = touchesBySubject.get(touch.subjectEntityId) ?? [];
        list.push(touch);
        touchesBySubject.set(touch.subjectEntityId, list);
    }
    for (const order of orders) {
        const subjectTouches = touchesBySubject.get(order.subjectEntityId);
        if (!subjectTouches || subjectTouches.length === 0)
            continue;
        const orderMs = order.placedAt.getTime();
        const distinctCampaigns = new Set<string>();
        for (const touch of subjectTouches) {
            const touchMs = touch.clickedAt.getTime();
            if (touchMs <= orderMs && orderMs - touchMs <= windowMs) {
                distinctCampaigns.add(touch.campaignId);
            }
        }
        if (distinctCampaigns.size === 0)
            continue;
        const share = order.totalGross / distinctCampaigns.size;
        for (const campaignId of distinctCampaigns) {
            if (options.filterCampaignId && campaignId !== options.filterCampaignId)
                continue;
            const key = `${campaignId}:${order.currencyCode}`;
            const existing = totals.get(key) ?? {
                campaignId,
                currencyCode: order.currencyCode,
                attributedRevenue: 0,
                attributedOrders: 0,
            };
            existing.attributedRevenue += share;
            existing.attributedOrders += 1;
            totals.set(key, existing);
        }
    }
    return Array.from(totals.values()).map((row) => ({
        ...row,
        attributedRevenue: Math.round(row.attributedRevenue * 100) / 100,
    }));
}
