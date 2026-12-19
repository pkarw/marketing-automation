/**
 * Apple Mail Privacy Protection filter for send-time optimisation.
 *
 * MPP prefetch opens the tracking pixel as soon as the message is delivered, often within two
 * seconds, and does so from Apple's proxy rather than from the reader. This module never stores
 * an IP or a user agent (the send-event table is deliberately free of both), so the heuristic
 * is the timestamp: an open that arrives less than two seconds after the send is treated as
 * automatic and is not counted as a human open. Clicks are never filtered — a click is a person.
 */
export const MPP_IMMEDIATE_OPEN_MS = 2000;
export function deliveryInstant(signal) {
    return signal.deliveredAt ?? signal.sentAt ?? null;
}
export function isImmediateMppOpen(signal) {
    if (signal.type !== 'opened')
        return false;
    const delivered = deliveryInstant(signal);
    if (!delivered)
        return false;
    const delta = signal.occurredAt.getTime() - delivered.getTime();
    return delta >= 0 && delta < MPP_IMMEDIATE_OPEN_MS;
}
export function filterMppOpens(signals) {
    const genuineOpens = [];
    const clicks = [];
    let filteredMppOpens = 0;
    for (const signal of signals) {
        if (signal.type === 'clicked') {
            clicks.push(signal);
            continue;
        }
        if (signal.type !== 'opened')
            continue;
        if (isImmediateMppOpen(signal)) {
            filteredMppOpens += 1;
            continue;
        }
        genuineOpens.push(signal);
    }
    return { genuineOpens, clicks, filteredMppOpens };
}
export function stoConfidence(input) {
    const evidence = input.clickCount + input.genuineOpenCount;
    if (input.clickCount >= input.minimum)
        return 'high';
    if (evidence >= input.minimum)
        return 'medium';
    return 'fallback';
}
