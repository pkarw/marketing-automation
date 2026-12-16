import type { GateDecision, SendPolicy } from "./types.js";
function localHourInZone(date: Date, timeZone: string): number {
    try {
        const formatted = new Intl.DateTimeFormat('en-US', {
            timeZone,
            hour: 'numeric',
            hour12: false,
        }).format(date);
        const parsed = Number.parseInt(formatted, 10);
        return Number.isFinite(parsed) ? parsed % 24 : date.getUTCHours();
    }
    catch {
        return date.getUTCHours();
    }
}
export function isWithinQuietHours(hour: number, start: number, end: number): boolean {
    if (start === end)
        return false;
    if (start < end) {
        return hour >= start && hour < end;
    }
    // Overnight window, e.g. 22:00 -> 08:00
    return hour >= start || hour < end;
}
/**
 * Advances `date` by whole hours until it is outside the configured quiet window.
 */
export function computeQuietHoursDeferral(now: Date, policy: SendPolicy | undefined, subjectTimeZone?: string | null): Date | null {
    if (!policy)
        return null;
    const start = policy.quietHoursStart;
    const end = policy.quietHoursEnd;
    if (typeof start !== 'number' || typeof end !== 'number')
        return null;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start > 23 || end < 0 || end > 23) {
        return null;
    }
    const zone = subjectTimeZone || policy.timeZone || 'UTC';
    const currentHour = localHourInZone(now, zone);
    if (!isWithinQuietHours(currentHour, start, end))
        return null;
    // Step forward hour by hour (at most 24 iterations) to land at the start of the first allowed hour.
    const base = new Date(now.getTime());
    base.setUTCMinutes(0, 0, 0);
    for (let offset = 1; offset <= 24; offset += 1) {
        const candidate = new Date(base.getTime() + offset * 3600000);
        const candidateHour = localHourInZone(candidate, zone);
        if (!isWithinQuietHours(candidateHour, start, end)) {
            return candidate;
        }
    }
    return null;
}
/**
 * Preferred send hour proposes, quiet hours dispose.
 */
export function computePreferredHourDeferral(now: Date, preferredHour: number | null | undefined, policy: SendPolicy | undefined, subjectTimeZone?: string | null): Date | null {
    if (!policy?.usePreferredSendHour)
        return null;
    if (typeof preferredHour !== 'number' || !Number.isInteger(preferredHour) || preferredHour < 0 || preferredHour > 23) {
        return null;
    }
    const zone = subjectTimeZone || policy.timeZone || 'UTC';
    const currentHour = localHourInZone(now, zone);
    if (currentHour === preferredHour)
        return null;
    const base = new Date(now.getTime());
    base.setUTCMinutes(0, 0, 0);
    for (let offset = 1; offset <= 24; offset += 1) {
        const candidate = new Date(base.getTime() + offset * 3600000);
        if (localHourInZone(candidate, zone) === preferredHour) {
            // Quiet hours always override a preferred hour proposal.
            const quietAdjusted = computeQuietHoursDeferral(candidate, policy, subjectTimeZone);
            return quietAdjusted ?? candidate;
        }
    }
    return null;
}
export type SendGateContext = {
    now: Date;
    suppressedByConsent: boolean;
    contactPausedUntil?: Date | null;
    contactMaxPerWeek?: number | null;
    sentLast24Hours: number;
    sentLast7Days: number;
    preferredSendHour?: number | null;
    subjectTimeZone?: string | null;
    policy?: SendPolicy;
};
/**
 * Evaluates all send gates in the spec's strict order:
 * 1. Consent (DROP — never defer)
 * 2. Customer pause (DEFER)
 * 3. Customer's own weekly cap (DROP)
 * 4. Preferred send hour (DEFER — quiet hours still dispose)
 * 5. Quiet hours (DEFER)
 * 6. Campaign/global frequency caps (DROP)
 */
export function evaluateSendGates(ctx: SendGateContext): GateDecision {
    if (ctx.suppressedByConsent) {
        return { action: 'drop', reason: 'unsubscribed' };
    }
    if (ctx.contactPausedUntil && ctx.contactPausedUntil.getTime() > ctx.now.getTime()) {
        return { action: 'defer', reason: 'contact_paused', resumeAt: ctx.contactPausedUntil };
    }
    if (typeof ctx.contactMaxPerWeek === 'number' &&
        ctx.contactMaxPerWeek >= 0 &&
        ctx.sentLast7Days >= ctx.contactMaxPerWeek) {
        return { action: 'drop', reason: 'contact_weekly_cap' };
    }
    const preferredDefer = computePreferredHourDeferral(ctx.now, ctx.preferredSendHour, ctx.policy, ctx.subjectTimeZone);
    if (preferredDefer) {
        return { action: 'defer', reason: 'preferred_send_hour', resumeAt: preferredDefer };
    }
    const quietDefer = computeQuietHoursDeferral(ctx.now, ctx.policy, ctx.subjectTimeZone);
    if (quietDefer) {
        return { action: 'defer', reason: 'quiet_hours', resumeAt: quietDefer };
    }
    if (typeof ctx.policy?.maxMessagesPerDay === 'number' &&
        ctx.policy.maxMessagesPerDay >= 0 &&
        ctx.sentLast24Hours >= ctx.policy.maxMessagesPerDay) {
        return { action: 'drop', reason: 'frequency_cap_daily' };
    }
    if (typeof ctx.policy?.maxMessagesPerWeek === 'number' &&
        ctx.policy.maxMessagesPerWeek >= 0 &&
        ctx.sentLast7Days >= ctx.policy.maxMessagesPerWeek) {
        return { action: 'drop', reason: 'frequency_cap_weekly' };
    }
    return { action: 'allow' };
}
