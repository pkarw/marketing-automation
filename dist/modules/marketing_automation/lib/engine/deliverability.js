/** Below this many attempts a rate is not a rate. Three failures out of three is a bad afternoon, not a trend. */
export const MINIMUM_ATTEMPTS = 20;
/** Above this share of failures a campaign is not sending, it is being refused. */
export const FAILURE_RATE_THRESHOLD = 0.3;
/**
 * Whether this campaign should be paused.
 *
 * Deliberately conservative in both directions: a small sample never trips it, and a campaign that is merely
 * unlucky is left alone — a guardrail that pauses working campaigns gets switched off, and then it is not a
 * guardrail.
 */
export function evaluateBreaker(window, options = {}) {
    const attempts = window.sent + window.failed;
    const minimum = options.minimumAttempts ?? MINIMUM_ATTEMPTS;
    if (attempts < minimum)
        return { trip: false, reason: 'too_few_attempts' };
    const failureRate = window.failed / attempts;
    if (failureRate < (options.threshold ?? FAILURE_RATE_THRESHOLD)) {
        return { trip: false, reason: 'within_tolerance' };
    }
    // Rounded to whole percent for the message a person reads; the decision used the exact value.
    return { trip: true, failureRate: Math.round(failureRate * 100) / 100, attempts };
}
