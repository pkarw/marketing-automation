/**
 * Domain warmup ramp and safety brake.
 *
 * The module never talks to an SMTP pool. It only caps how many promotional
 * messages a CommunicationChannel may send in a UTC day.
 */
export const DEFAULT_WARMUP = {
    startPerDay: 200,
    targetPerDay: 20000,
    profile: 'standard' as const,
    bounceBrake: 0.02,
    spamBrake: 0.001,
    prioritizeEngaged: true,
};
export type WarmupProfile = 'conservative' | 'standard' | 'custom';
export function dailyGrowthRate(profile: WarmupProfile, customRate?: number): number {
    if (profile === 'conservative')
        return 0.2;
    if (profile === 'custom' && typeof customRate === 'number' && customRate > 0)
        return customRate;
    return 0.35;
}
export function warmupLimitForDay(input: {
    dayIndex: number;
    startPerDay: number;
    targetPerDay: number;
    profile: WarmupProfile;
    customRate?: number;
}): number {
    const day = Math.max(0, Math.floor(input.dayIndex));
    const growth = dailyGrowthRate(input.profile, input.customRate);
    const raw = input.startPerDay * (1 + growth) ** day;
    return Math.min(input.targetPerDay, Math.max(input.startPerDay, Math.round(raw)));
}
export function warmupPlanDays(input: {
    startPerDay: number;
    targetPerDay: number;
    profile: WarmupProfile;
    customRate?: number;
}): number {
    if (input.targetPerDay <= input.startPerDay)
        return 1;
    let day = 0;
    while (warmupLimitForDay({ ...input, dayIndex: day }) < input.targetPerDay && day < 90)
        day += 1;
    return day + 1;
}
export function warmupBrakeTripped(input: {
    sent: number;
    hardBounces: number;
    complaints: number;
    bounceBrake: number;
    spamBrake: number;
    minSample?: number;
}): {
    tripped: boolean;
    reason: 'bounce' | 'spam' | null;
    bounceRate: number;
    spamRate: number;
} {
    const minSample = input.minSample ?? 50;
    const bounceRate = input.sent > 0 ? input.hardBounces / input.sent : 0;
    const spamRate = input.sent > 0 ? input.complaints / input.sent : 0;
    if (input.sent < minSample)
        return { tripped: false, reason: null, bounceRate, spamRate };
    if (bounceRate > input.bounceBrake)
        return { tripped: true, reason: 'bounce', bounceRate, spamRate };
    if (spamRate > input.spamBrake)
        return { tripped: true, reason: 'spam', bounceRate, spamRate };
    return { tripped: false, reason: null, bounceRate, spamRate };
}
export function remainingWarmupCapacity(limit: number, sent: number): number {
    return Math.max(0, limit - sent);
}
