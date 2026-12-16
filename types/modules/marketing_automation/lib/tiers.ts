import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingCustomerScoreEntry } from "../data/entities.js";
import type { MarketingScope } from "./scope.js";
export type LoyaltyTierDefinition = {
    id: string;
    minPoints: number;
};
export const DEFAULT_LOYALTY_TIERS: readonly LoyaltyTierDefinition[] = [
    { id: 'bronze', minPoints: 0 },
    { id: 'silver', minPoints: 100 },
    { id: 'gold', minPoints: 500 },
] as const;
export function resolveTierForPoints(points: number, tiers: readonly LoyaltyTierDefinition[] = DEFAULT_LOYALTY_TIERS): {
    tier: string | null;
    tierRank: number;
    nextTier: LoyaltyTierDefinition | null;
    pointsToNextTier: number | null;
} {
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
export async function loadSubjectScore(em: EntityManager, scope: MarketingScope, subjectEntityId: string): Promise<{
    points: number;
    tier: string | null;
    tierRank: number;
    nextTier: LoyaltyTierDefinition | null;
    pointsToNextTier: number | null;
}> {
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
