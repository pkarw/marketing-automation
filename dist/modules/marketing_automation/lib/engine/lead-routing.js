/**
 * Picks the rep, or explains why nobody was picked.
 *
 * **An already-owned lead is left alone unless asked otherwise.** Taking a customer away from the rep who has
 * been talking to them is the single most damaging thing a routing rule can do, and it is exactly what a
 * campaign re-entry or a redelivered job would cause if the default were to reassign.
 */
export function chooseAssignee(input) {
    if (input.currentOwnerUserId && !input.reassign)
        return { assign: false, reason: 'already_owned' };
    // Deterministic tie-breaking depends on this order, so it is a codepoint comparison rather than a locale one.
    const pool = [...new Set(input.pool.filter((userId) => userId.trim().length > 0))].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
    if (pool.length === 0)
        return { assign: false, reason: 'empty_pool' };
    let best = pool[0];
    let bestLoad = input.load[best] ?? 0;
    for (const userId of pool.slice(1)) {
        const load = input.load[userId] ?? 0;
        // Strictly less: equal load keeps the earlier id, which is what makes the tie-break deterministic.
        if (load < bestLoad) {
            best = userId;
            bestLoad = load;
        }
    }
    return { assign: true, userId: best };
}
/**
 * Whether this rep's digest is worth sending.
 *
 * A digest saying "you got no new leads" is a notification that teaches people to ignore notifications. The
 * total is included for context but never a reason to send on its own.
 */
export function digestIsWorthSending(digest) {
    return digest.newLeads.length > 0;
}
