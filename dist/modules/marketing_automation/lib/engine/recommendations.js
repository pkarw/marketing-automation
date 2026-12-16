/**
 * Below this many distinct customers a pairing is a coincidence, not a pattern.
 *
 * One person buying a kettle and a guitar string in the same order is not a reason to offer guitar
 * strings to everyone who buys a kettle. Two is a low bar, but it is the difference between evidence and
 * an anecdote, and a shop with little history falls back to best-sellers rather than to noise.
 */
export const MINIMUM_AFFINITY_CUSTOMERS = 2;
/** Nobody reads the eleventh suggestion, and a longer list is a slower query for no gain. */
export const MAX_RECOMMENDATIONS = 10;
function byAffinity(left, right) {
    // Distinct customers before raw co-occurrences: one customer ordering the same pair five times is
    // weaker evidence than five customers ordering it once, and counting lines would rank it higher.
    if (right.distinctCustomers !== left.distinctCustomers)
        return right.distinctCustomers - left.distinctCustomers;
    if (right.coOccurrences !== left.coOccurrences)
        return right.coOccurrences - left.coOccurrences;
    // A stable final tie-break, so the same customer sees the same order on a resend rather than a shuffle.
    return left.sku.localeCompare(right.sku);
}
function byBestSeller(left, right) {
    if (right.orders !== left.orders)
        return right.orders - left.orders;
    return left.sku.localeCompare(right.sku);
}
/**
 * Ranks and pads, excluding what the customer already owns.
 *
 * Excluding owned products is right for the general case and wrong for consumables — someone who bought
 * coffee wants coffee again. That case is the reorder-cycle engine's, which knows a product's interval;
 * guessing here would offer a fridge to somebody who just bought a fridge.
 */
export function rankRecommendations(input) {
    const limit = Math.max(0, Math.min(input.limit, MAX_RECOMMENDATIONS));
    if (limit === 0)
        return [];
    const excluded = new Set(input.alreadyPurchased);
    const chosen = [];
    const taken = new Set();
    const push = (sku, name, source) => {
        if (chosen.length >= limit)
            return;
        if (!sku || excluded.has(sku) || taken.has(sku))
            return;
        taken.add(sku);
        chosen.push({ sku, name: name || sku, source });
    };
    for (const candidate of [...input.affinity].sort(byAffinity)) {
        if (candidate.distinctCustomers < MINIMUM_AFFINITY_CUSTOMERS)
            continue;
        push(candidate.sku, candidate.name, 'affinity');
    }
    for (const candidate of [...input.bestSellers].sort(byBestSeller)) {
        push(candidate.sku, candidate.name, 'bestSeller');
    }
    return chosen;
}
