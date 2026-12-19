import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingBanditState, MarketingBanditWeightLog, MarketingCampaign, MarketingCampaignRun, MarketingMessageSend, MarketingMessageSendEvent } from "../data/entities.js";
import { DEFAULT_EXPLORATION_FLOOR, DEFAULT_MIN_CONVERSIONS, DEFAULT_MIN_SAMPLE_SIZE, estimatedLiftVsEqual, thompsonWeights, type BanditArmStats, type BanditGoal, } from "./engine/bandit.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { isUniqueViolation } from "@open-mercato/shared/lib/db/pg-errors";
import { markPrimarySticky, withMarketingXactLock } from "./concurrency.js";
type Scope = {
    tenantId: string;
    organizationId: string;
};
export async function loadOrCreateBanditState(em: EntityManager, scope: Scope, campaignId: string, stepId: string, goal: BanditGoal = 'net_revenue'): Promise<MarketingBanditState> {
    return withMarketingXactLock(em, `bandit:${campaignId}`, (tx) => loadOrCreateBanditStateUnlocked(tx, scope, campaignId, stepId, goal));
}
async function loadOrCreateBanditStateUnlocked(em: EntityManager, scope: Scope, campaignId: string, stepId: string, goal: BanditGoal = 'net_revenue'): Promise<MarketingBanditState> {
    const existing = await findOneWithDecryption(em, MarketingBanditState, { ...scope, campaignId, stepId }, undefined, scope);
    if (existing)
        return existing;
    const created = em.create(MarketingBanditState, {
        ...scope,
        campaignId,
        stepId,
        goal,
        explorationFloor: String(DEFAULT_EXPLORATION_FLOOR),
        minSampleSize: DEFAULT_MIN_SAMPLE_SIZE,
        minConversions: DEFAULT_MIN_CONVERSIONS,
        weights: {},
        stats: {},
    });
    em.persist(created);
    try {
        await em.flush();
    }
    catch (error) {
        if (!isUniqueViolation(error))
            throw error;
        const raced = await findOneWithDecryption(em, MarketingBanditState, { ...scope, campaignId, stepId }, undefined, scope);
        if (raced)
            return raced;
        throw error;
    }
    return created;
}
async function collectArmStats(em: EntityManager, scope: Scope, campaignId: string, stepId: string, keys: string[]): Promise<BanditArmStats[]> {
    const runs = await findWithDecryption(em, MarketingCampaignRun, { ...scope, campaignId }, undefined, scope);
    const stats = new Map(keys.map((key) => [key, { key, impressions: 0, clicks: 0, conversions: 0, netRevenue: 0 }]));
    for (const run of runs) {
        const choice = (run.variantChoices ?? {}) as Record<string, string>;
        const key = choice[stepId];
        if (!key || !stats.has(key))
            continue;
        const arm = stats.get(key)!;
        arm.impressions += 1;
        const sends = await findWithDecryption(em, MarketingMessageSend, { ...scope, runId: run.id }, undefined, scope);
        const sendIds = sends.map((send) => send.id);
        if (sendIds.length > 0) {
            const clicks = await em.count(MarketingMessageSendEvent, { ...scope, sendId: { $in: sendIds }, type: 'clicked' });
            arm.clicks += clicks > 0 ? 1 : 0;
        }
        const revenue = Number((run.context as Record<string, unknown> | null)?.attributedNetRevenue ?? 0);
        if (Number.isFinite(revenue) && revenue > 0) {
            arm.conversions += 1;
            arm.netRevenue += revenue;
        }
    }
    return [...stats.values()];
}
export async function recalculateBandit(em: EntityManager, scope: Scope, campaignId: string, stepId: string, keys: string[], now: Date): Promise<MarketingBanditState> {
    return withMarketingXactLock(em, `bandit:${campaignId}`, async (tx) => {
        return recalculateBanditLocked(tx, scope, campaignId, stepId, keys, now);
    });
}
async function recalculateBanditLocked(em: EntityManager, scope: Scope, campaignId: string, stepId: string, keys: string[], now: Date): Promise<MarketingBanditState> {
    const state = await loadOrCreateBanditStateUnlocked(em, scope, campaignId, stepId);
    if (state.lockedWinner) {
        const weights = Object.fromEntries(keys.map((key) => [key, key === state.lockedWinner ? 1 : 0]));
        state.weights = weights;
        state.coldStart = false;
        state.lastRecalculatedAt = now;
        await em.flush();
        return state;
    }
    const arms = await collectArmStats(em, scope, campaignId, stepId, keys);
    const result = thompsonWeights({
        arms,
        goal: state.goal,
        explorationFloor: Number(state.explorationFloor),
        minSampleSize: state.minSampleSize,
        minConversions: state.minConversions,
        seed: now.getTime() % 1000000,
    });
    const previous = { ...state.weights };
    state.weights = result.weights;
    state.coldStart = result.coldStart;
    state.stats = {
        arms,
        lift: estimatedLiftVsEqual(arms, result.weights),
    };
    state.lastRecalculatedAt = now;
    em.persist(em.create(MarketingBanditWeightLog, {
        ...scope,
        campaignId,
        stepId,
        previousWeights: previous,
        nextWeights: result.weights,
        stats: state.stats,
    }));
    await em.flush();
    markPrimarySticky();
    return state;
}
export async function recalculateAllBandits(em: EntityManager, scope: Scope, now: Date): Promise<number> {
    const campaigns = await findWithDecryption(em, MarketingCampaign, { ...scope, deletedAt: null, isEnabled: true }, undefined, scope);
    let updated = 0;
    for (const campaign of campaigns) {
        const definition = campaign.definition as {
            steps?: Array<{
                id: string;
                type: string;
                params?: Record<string, unknown>;
            }>;
        };
        const walk = (steps: Array<{
            id: string;
            type: string;
            params?: Record<string, unknown>;
        }> | undefined) => {
            for (const step of steps ?? []) {
                if (step.type === 'split' && step.params?.mode === 'bandit') {
                    const variants = Array.isArray(step.params.variants) ? step.params.variants as Array<{
                        key?: string;
                    }> : [];
                    const keys = variants.map((variant) => variant.key).filter((key): key is string => Boolean(key));
                    void keys;
                }
                const nested = step.params?.variants;
                if (Array.isArray(nested)) {
                    for (const lane of nested as Array<{
                        steps?: Array<{
                            id: string;
                            type: string;
                            params?: Record<string, unknown>;
                        }>;
                    }>) {
                        walk(lane.steps);
                    }
                }
            }
        };
        walk(definition.steps);
        const banditSteps: Array<{
            id: string;
            keys: string[];
        }> = [];
        const collect = (steps: Array<{
            id: string;
            type: string;
            params?: Record<string, unknown>;
        }> | undefined) => {
            for (const step of steps ?? []) {
                if (step.type === 'split' && (step.params?.mode === 'bandit' || step.params?.intelligentSelection === true)) {
                    const variants = Array.isArray(step.params.variants) ? step.params.variants as Array<{
                        key?: string;
                        steps?: unknown;
                    }> : [];
                    banditSteps.push({
                        id: step.id,
                        keys: variants.map((variant) => variant.key).filter((key): key is string => Boolean(key)),
                    });
                    for (const lane of variants)
                        collect(lane.steps as never);
                }
            }
        };
        collect(definition.steps);
        for (const step of banditSteps) {
            if (step.keys.length < 2)
                continue;
            await recalculateBandit(em, scope, campaign.id, step.id, step.keys, now);
            updated += 1;
        }
    }
    return updated;
}
export async function lockBanditWinner(em: EntityManager, scope: Scope, campaignId: string, stepId: string, winner: string): Promise<MarketingBanditState> {
    return withMarketingXactLock(em, `bandit:${campaignId}`, async (tx) => {
        const state = await loadOrCreateBanditStateUnlocked(tx, scope, campaignId, stepId);
        state.lockedWinner = winner;
        const keys = Object.keys(state.weights);
        state.weights = Object.fromEntries((keys.length ? keys : [winner]).map((key) => [key, key === winner ? 1 : 0]));
        state.coldStart = false;
        await tx.flush();
        markPrimarySticky();
        return state;
    });
}
export async function banditPerformance(em: EntityManager, scope: Scope, campaignId: string, stepId?: string) {
    const where = stepId ? { ...scope, campaignId, stepId } : { ...scope, campaignId };
    const states = await findWithDecryption(em, MarketingBanditState, where, undefined, scope);
    const logs = await findWithDecryption(em, MarketingBanditWeightLog, { ...scope, campaignId }, { orderBy: { createdAt: 'DESC' }, limit: 50 }, scope);
    return {
        states: states.map((state) => ({
            stepId: state.stepId,
            goal: state.goal,
            explorationFloor: Number(state.explorationFloor),
            coldStart: state.coldStart,
            lockedWinner: state.lockedWinner ?? null,
            weights: state.weights,
            stats: state.stats,
            lastRecalculatedAt: state.lastRecalculatedAt?.toISOString() ?? null,
            minSampleSize: state.minSampleSize,
        })),
        logs: logs.map((log) => ({
            stepId: log.stepId,
            previousWeights: log.previousWeights,
            nextWeights: log.nextWeights,
            createdAt: log.createdAt.toISOString(),
        })),
    };
}
export async function banditWeightsForStep(em: EntityManager, scope: Scope, campaignId: string, stepId: string): Promise<Record<string, number> | null> {
    const state = await findOneWithDecryption(em, MarketingBanditState, { ...scope, campaignId, stepId }, undefined, scope);
    if (!state || Object.keys(state.weights).length === 0)
        return null;
    return state.weights;
}
