/**
 * The default ladder.
 *
 * Present so the feature works before anybody configures anything — a tier system that requires
 * setup before it does anything is a tier system nobody sees.
 */
export const DEFAULT_TIER_THRESHOLDS = [
    { key: 'bronze', minPoints: 0 },
    { key: 'silver', minPoints: 100 },
    { key: 'gold', minPoints: 500 },
];
/**
 * Normalises a configured ladder.
 *
 * Sorted ascending and de-duplicated by bound, because the resolution below walks it downwards and a
 * ladder in the wrong order would silently award the wrong tier rather than fail. A malformed entry is
 * dropped; an empty result falls back to the defaults, because "no tiers at all" is never what
 * somebody meant by editing the setting.
 */
export function normalizeTierThresholds(input) {
    if (!Array.isArray(input))
        return DEFAULT_TIER_THRESHOLDS;
    const parsed = [];
    const seenBounds = new Set();
    for (const candidate of input) {
        if (!candidate || typeof candidate !== 'object')
            continue;
        const entry = candidate;
        const key = typeof entry.key === 'string' ? entry.key.trim() : '';
        const minPoints = typeof entry.minPoints === 'number' ? entry.minPoints : Number(entry.minPoints);
        if (!key || !Number.isFinite(minPoints))
            continue;
        if (seenBounds.has(minPoints))
            continue;
        seenBounds.add(minPoints);
        parsed.push({ key, minPoints });
    }
    if (parsed.length === 0)
        return DEFAULT_TIER_THRESHOLDS;
    return parsed.sort((left, right) => left.minPoints - right.minPoints);
}
/** The highest tier whose bound the score has reached. */
export function resolveTier(points, thresholds = DEFAULT_TIER_THRESHOLDS) {
    const ladder = normalizeTierThresholds(thresholds);
    let rank = -1;
    for (let index = 0; index < ladder.length; index += 1) {
        if (points >= ladder[index].minPoints)
            rank = index;
        else
            break;
    }
    const next = ladder[rank + 1];
    return {
        key: rank >= 0 ? ladder[rank].key : null,
        rank,
        pointsToNext: next ? next.minPoints - points : null,
    };
}
