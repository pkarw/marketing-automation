import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaign, MarketingCircuitBreakerEvent, MarketingSenderPool } from "../data/entities.js";
import { evaluateBimi, evaluatePoolCircuit, recommendedBimiRecord, smtpExplanation, transactionalAutoPauseForbidden, } from "./engine/sender-pools.js";
import type { MarketingScope } from "./v012-scope.js";
export async function listSenderPools(em: EntityManager, scope: MarketingScope) {
    const pools = await findWithDecryption(em, MarketingSenderPool, scope, { orderBy: { name: 'ASC' } }, scope);
    const events = await findWithDecryption(em, MarketingCircuitBreakerEvent, scope, { orderBy: { createdAt: 'DESC' }, limit: 20 }, scope);
    return {
        items: pools.map((pool) => ({
            id: pool.id,
            name: pool.name,
            poolType: pool.poolType,
            communicationChannelId: pool.communicationChannelId ?? null,
            fallbackChannelId: pool.fallbackChannelId ?? null,
            salesChannelIds: pool.salesChannelIdsJson ?? [],
            sendingDomain: pool.sendingDomain ?? null,
            bimiStatus: pool.bimiStatus ?? 'missing',
            vmcStatus: pool.vmcStatus ?? 'missing',
            postmasterReputation: pool.postmasterReputation ?? null,
            sndsStatus: pool.sndsStatus ?? null,
            circuitStatus: pool.circuitStatus,
            circuitMode: pool.poolType === 'transactional' && pool.circuitMode === 'auto_pause' ? 'alert_only' : pool.circuitMode,
            trippedAt: pool.trippedAt?.toISOString() ?? null,
            reputationSyncedAt: pool.reputationSyncedAt?.toISOString() ?? null,
        })),
        tripped: pools.filter((pool) => pool.circuitStatus === 'tripped').map((pool) => ({ id: pool.id, name: pool.name })),
        events: events.map((event) => ({
            id: event.id,
            senderPoolId: event.senderPoolId,
            eventKind: event.eventKind,
            hardBounceRate: event.hardBounceRate,
            complaintRate: event.complaintRate,
            attempts: event.attempts,
            createdAt: event.createdAt.toISOString(),
        })),
    };
}
export async function upsertSenderPool(em: EntityManager, scope: MarketingScope, input: {
    id?: string;
    name: string;
    poolType: 'transactional' | 'marketing';
    communicationChannelId?: string | null;
    fallbackChannelId?: string | null;
    salesChannelIds?: string[];
    campaignCategories?: string[];
    sendingDomain?: string | null;
    circuitMode?: string;
    hardBounceThreshold?: number;
    complaintThreshold?: number;
    windowMinutes?: number;
    minAttempts?: number;
}) {
    const existing = input.id
        ? await findOneWithDecryption(em, MarketingSenderPool, { id: input.id, ...scope }, undefined, scope)
        : null;
    const pool = existing ?? em.create(MarketingSenderPool, { ...scope, name: input.name });
    pool.name = input.name;
    pool.poolType = input.poolType;
    pool.communicationChannelId = input.communicationChannelId ?? null;
    pool.fallbackChannelId = input.fallbackChannelId ?? null;
    pool.salesChannelIdsJson = input.salesChannelIds ?? [];
    pool.campaignCategoriesJson = input.campaignCategories ?? [];
    pool.sendingDomain = input.sendingDomain ?? null;
    pool.hardBounceThreshold = input.hardBounceThreshold ?? 0.05;
    pool.complaintThreshold = input.complaintThreshold ?? 0.003;
    pool.windowMinutes = input.windowMinutes ?? 15;
    pool.minAttempts = input.minAttempts ?? 100;
    pool.circuitMode = input.poolType === 'transactional'
        ? (input.circuitMode === 'fallback' ? 'fallback' : 'alert_only')
        : 'auto_pause';
    if (!existing)
        em.persist(pool);
    await em.flush();
    return pool;
}
export async function checkPoolBimi(em: EntityManager, scope: MarketingScope, poolId: string, dnsTxt?: string | null, svg?: string | null) {
    const pool = await findOneWithDecryption(em, MarketingSenderPool, { id: poolId, ...scope }, undefined, scope);
    if (!pool)
        return null;
    const result = evaluateBimi({ dnsTxt, svg: svg ?? pool.bimiLogoSvg, vmcExpiresAt: pool.vmcExpiresAt });
    pool.bimiStatus = result.dnsRecord === 'ok' && result.svgTinyPs === 'ok' ? (result.vmc === 'ok' ? 'active_vmc' : 'missing_vmc') : result.svgTinyPs === 'invalid' ? 'svg_error' : 'missing';
    pool.vmcStatus = result.vmc;
    if (svg)
        pool.bimiLogoSvg = svg;
    await em.flush();
    return {
        ...result,
        recommendedRecord: pool.sendingDomain ? recommendedBimiRecord(pool.sendingDomain, `https://${pool.sendingDomain}/bimi.svg`) : null,
        status: pool.bimiStatus,
    };
}
export async function loadPoolReputation(em: EntityManager, scope: MarketingScope, poolId: string) {
    const pool = await findOneWithDecryption(em, MarketingSenderPool, { id: poolId, ...scope }, undefined, scope);
    if (!pool)
        return null;
    return {
        id: pool.id,
        postmasterReputation: pool.postmasterReputation,
        sndsStatus: pool.sndsStatus,
        spamRate: pool.spamRateJson ?? [],
        syncedAt: pool.reputationSyncedAt?.toISOString() ?? null,
        connected: Boolean(pool.postmasterCredentialRef || pool.sndsCredentialRef),
    };
}
export async function refreshPoolReputation(em: EntityManager, scope: MarketingScope, poolId: string) {
    const pool = await findOneWithDecryption(em, MarketingSenderPool, { id: poolId, ...scope }, undefined, scope);
    if (!pool)
        return null;
    pool.reputationSyncedAt = new Date();
    pool.postmasterReputation = pool.postmasterReputation ?? 'unknown';
    pool.sndsStatus = pool.sndsStatus ?? 'unknown';
    await em.flush();
    return loadPoolReputation(em, scope, poolId);
}
export async function evaluateAndTripPool(em: EntityManager, scope: MarketingScope, poolId: string, window: {
    attempts: number;
    hardBounces: number;
    complaints: number;
}, topTriggers: Array<{
    domain: string;
    smtpCode: string;
    attempts: number;
    share: number;
}>) {
    const pool = await findOneWithDecryption(em, MarketingSenderPool, { id: poolId, ...scope }, undefined, scope);
    if (!pool)
        return null;
    const decision = evaluatePoolCircuit({
        poolType: pool.poolType,
        circuitMode: pool.circuitMode as 'auto_pause' | 'alert_only' | 'fallback',
        window,
        hardBounceThreshold: pool.hardBounceThreshold,
        complaintThreshold: pool.complaintThreshold,
        minAttempts: pool.minAttempts,
    });
    if (!decision.trip)
        return { decision, pool };
    if (transactionalAutoPauseForbidden(pool.poolType, decision.action === 'pause' ? 'pause' : decision.action)) {
        pool.circuitStatus = 'alert';
    }
    else if (decision.action === 'pause') {
        pool.circuitStatus = 'tripped';
        pool.trippedAt = new Date();
        const campaigns = await findWithDecryption(em, MarketingCampaign, { ...scope, isEnabled: true }, undefined, scope);
        for (const campaign of campaigns.slice(0, 20)) {
            campaign.breakerTrippedAt = new Date();
        }
    }
    else {
        pool.circuitStatus = decision.action;
    }
    const event = em.create(MarketingCircuitBreakerEvent, {
        ...scope,
        senderPoolId: pool.id,
        eventKind: decision.action,
        hardBounceRate: decision.hardBounceRate,
        complaintRate: decision.complaintRate,
        attempts: decision.attempts,
        sampleErrorSummary: topTriggers.map((row) => `${row.domain} ${row.smtpCode}`).join('; ').slice(0, 500),
        topTriggersJson: topTriggers.map((row) => ({ ...row, ...smtpExplanation(row.smtpCode) })),
    });
    em.persist(event);
    await em.flush();
    return { decision, pool, event };
}
export async function resumeSenderPool(em: EntityManager, scope: MarketingScope, poolId: string, note: string, softResume: boolean, createdBy: string | null) {
    const pool = await findOneWithDecryption(em, MarketingSenderPool, { id: poolId, ...scope }, undefined, scope);
    if (!pool)
        return null;
    pool.circuitStatus = 'ok';
    pool.trippedAt = null;
    pool.softResumeUntil = softResume ? new Date(Date.now() + 60 * 60000) : null;
    const event = em.create(MarketingCircuitBreakerEvent, {
        ...scope,
        senderPoolId: pool.id,
        eventKind: 'resumed',
        operatorNote: note,
        createdBy,
    });
    em.persist(event);
    await em.flush();
    return pool;
}
export async function pruneCircuitBreakerEvents(em: EntityManager, scope: MarketingScope, now: Date): Promise<number> {
    const cutoff = new Date(now.getTime() - 180 * 86400000);
    const rows = await findWithDecryption(em, MarketingCircuitBreakerEvent, { ...scope, createdAt: { $lt: cutoff } }, undefined, scope);
    for (const row of rows)
        em.remove(row);
    if (rows.length > 0)
        await em.flush();
    return rows.length;
}
