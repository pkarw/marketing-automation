/**
 * Daily anomaly detector. Pure z-score over a baseline series.
 */
export type DailyPoint = {
    day: string;
    value: number;
};
export type AnomalySignal = {
    kind: 'revenue' | 'deliverability' | 'rfm_at_risk' | 'wms_overstock';
    priority: 'critical' | 'high' | 'opportunity';
    zScore: number | null;
    dropPercent: number | null;
    baselineDays: number;
    collecting: boolean;
};
export const MIN_BASELINE_DAYS = 14;
export function mean(values: number[]): number {
    if (values.length === 0)
        return 0;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
}
export function stdev(values: number[]): number {
    if (values.length < 2)
        return 0;
    const avg = mean(values);
    const variance = values.reduce((sum, value) => sum + (value - avg) ** 2, 0) / (values.length - 1);
    return Math.sqrt(variance);
}
export function zScore(latest: number, baseline: number[]): number | null {
    const sd = stdev(baseline);
    if (sd === 0)
        return latest === mean(baseline) ? 0 : null;
    return (latest - mean(baseline)) / sd;
}
export function detectRevenueAnomaly(series: DailyPoint[]): AnomalySignal {
    if (series.length < MIN_BASELINE_DAYS) {
        return { kind: 'revenue', priority: 'high', zScore: null, dropPercent: null, baselineDays: series.length, collecting: true };
    }
    const latest = series[series.length - 1]?.value ?? 0;
    const baseline = series.slice(0, -1).map((point) => point.value);
    const avg = mean(baseline);
    const dropPercent = avg > 0 ? ((avg - latest) / avg) * 100 : 0;
    const z = zScore(latest, baseline);
    const hit = dropPercent > 20 || (z != null && z < -2);
    return {
        kind: 'revenue',
        priority: dropPercent > 35 ? 'critical' : 'high',
        zScore: z,
        dropPercent,
        baselineDays: baseline.length,
        collecting: false,
        ...(hit ? {} : { dropPercent: dropPercent > 0 ? dropPercent : 0 }),
    };
}
export function revenueAnomalyFired(signal: AnomalySignal): boolean {
    if (signal.collecting)
        return false;
    return (signal.dropPercent ?? 0) > 20 || (signal.zScore != null && signal.zScore < -2);
}
export function detectDeliverabilitySpike(input: {
    bounceRate: number;
    complaintRate: number;
    baselineBounce: number;
}): AnomalySignal {
    const bounceHit = input.bounceRate > 0.02 || input.bounceRate > input.baselineBounce * 2;
    const complaintHit = input.complaintRate > 0.001;
    return {
        kind: 'deliverability',
        priority: complaintHit || input.bounceRate > 0.05 ? 'critical' : 'high',
        zScore: null,
        dropPercent: input.baselineBounce > 0 ? ((input.bounceRate - input.baselineBounce) / input.baselineBounce) * 100 : null,
        baselineDays: MIN_BASELINE_DAYS,
        collecting: false,
        ...(bounceHit || complaintHit ? {} : {}),
    };
}
export function deliverabilityFired(input: {
    bounceRate: number;
    complaintRate: number;
    baselineBounce: number;
}): boolean {
    return input.bounceRate > 0.02 || input.complaintRate > 0.001 || input.bounceRate > input.baselineBounce * 2;
}
export function rfmAtRiskFired(moved: number, baseline: number): boolean {
    return moved >= Math.max(10, baseline * 1.5);
}
export function wmsOverstockFired(input: {
    onHand: number;
    rotationDropPercent: number;
}): boolean {
    return input.onHand >= 40 && input.rotationDropPercent >= 40;
}
export function growthPlanMarkdown(plan: {
    title: string;
    diagnosis: string;
    artifacts: string[];
    reach?: string;
    reviewUrl?: string;
}): string {
    return [
        `# ${plan.title}`,
        '',
        plan.diagnosis,
        '',
        '## Proposed drafts',
        ...plan.artifacts.map((line) => `- ${line}`),
        plan.reach ? `\nReach after guards: ${plan.reach}` : '',
        plan.reviewUrl ? `\nReview: ${plan.reviewUrl}` : '',
        '',
        'HITL: drafts only. A person must publish or send.',
    ].filter(Boolean).join('\n');
}
