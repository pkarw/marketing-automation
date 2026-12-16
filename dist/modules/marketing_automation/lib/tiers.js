import { MarketingCustomerScoreEntry } from "../data/entities.js";
export const DEFAULT_LOYALTY_TIERS = [
    { id: 'bronze', minPoints: 0 },
    { id: 'silver', minPoints: 100 },
    { id: 'gold', minPoints: 500 },
];
export function resolveTierForPoints(points, tiers = DEFAULT_LOYALTY_TIERS) {
    const sorted = [...tiers].sort((a, b) => a.minPoints - b.minPoints);
    let matchedIdx = -1;
    for (let idx = 0; idx < sorted.length; idx += 1) {
        if (points >= sorted[idx].minPoints)
            matchedIdx = idx;
    }
    const tier = matchedIdx >= 0 ? sorted[matchedIdx].id : null;
    const nextTier = matchedIdx + 1 < sorted.length ? sorted[matchedIdx + 1] : null;
    const pointsToNextTier = nextTier ? Math.max(0, nextTier.minPoints - points) : null;
    return { tier, tierRank: matchedIdx, nextTier, pointsToNextTier };
}
export async function loadSubjectScore(em, scope, subjectEntityId) {
    const entries = await em.find(MarketingCustomerScoreEntry, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        subjectEntityId,
    });
    const points = entries.reduce((sum, entry) => sum + entry.points, 0);
    return {
        points,
        ...resolveTierForPoints(points),
    };
}
