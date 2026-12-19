import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingFatigueDecision, MarketingFatiguePolicy, MarketingMessageSend, MarketingRunWait, } from "../data/entities.js";
import { DEFAULT_FATIGUE_POLICY, evaluateFatigue, inferPriority, nextFatigueSlot, type FatigueChannel, type FatigueCounts, type FatigueDecision, type FatiguePolicy, type FatiguePriority, } from "./engine/fatigue.js";
import { loadContactPreference } from "./preferences.js";
import { markPrimarySticky, withMarketingXactLock, withPrimaryRead } from "./concurrency.js";
import { isTransientLockDbError, isUniqueViolation } from "@open-mercato/shared/lib/db/pg-errors";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export type FatigueScope = {
    tenantId: string;
    organizationId: string;
};
const MARKETING_CHANNELS: FatigueChannel[] = ['email', 'sms', 'portal', 'push'];
export function toEnginePolicy(row: MarketingFatiguePolicy | null): FatiguePolicy {
    if (!row)
        return DEFAULT_FATIGUE_POLICY;
    return {
        enabled: row.enabled,
        max24h: row.max24h,
        max7d: row.max7d,
        max30d: row.max30d ?? null,
        channelCaps: row.channelCaps ?? {},
        allowHighPriorityOverflow: row.allowHighPriorityOverflow,
        onLimit: row.onLimit,
        maxDeferHours: row.maxDeferHours,
    };
}
export async function loadFatiguePolicy(em: EntityManager, scope: FatigueScope, salesChannelId?: string | null): Promise<MarketingFatiguePolicy | null> {
    if (salesChannelId) {
        const branded = await findOneWithDecryption(em, MarketingFatiguePolicy, { ...scope, salesChannelId }, undefined, scope);
        if (branded?.scope === 'sales_channel')
            return branded;
    }
    return findOneWithDecryption(em, MarketingFatiguePolicy, { ...scope, salesChannelId: null }, undefined, scope);
}
export async function countMarketingSends(em: EntityManager, scope: FatigueScope, subjectEntityId: string, now: Date, salesChannelId?: string | null, policyScope?: 'tenant' | 'sales_channel'): Promise<FatigueCounts> {
    const since30 = new Date(now.getTime() - 30 * 86400000);
    const rows = await findWithDecryption(em, MarketingMessageSend, {
        ...scope,
        subjectEntityId,
        status: { $in: ['sent', 'reserved'] },
        sentAt: { $gte: since30 },
    }, undefined, scope);
    const marketing = rows.filter((row) => MARKETING_CHANNELS.includes(row.channel as FatigueChannel) || row.channel === 'email' || row.channel === 'sms' || row.channel === 'push');
    const sendRunIds = new Set(rows.map((row) => row.runId).filter((id): id is string => typeof id === 'string' && id.length > 0));
    /**
     * Allow decisions are the reservation that closes the check-then-increment race.
     * A later send for the same run is counted once: the send row replaces the allow.
     */
    const allows = await findWithDecryption(em, MarketingFatigueDecision, {
        ...scope,
        subjectEntityId,
        action: 'allow',
        createdAt: { $gte: since30 },
    }, undefined, scope);
    const pendingAllows = allows.filter((row) => !row.runId || !sendRunIds.has(row.runId));
    const stamps = [
        ...marketing.map((row) => ({ at: row.sentAt, channel: row.channel })),
        ...pendingAllows.map((row) => ({ at: row.createdAt, channel: row.channel })),
    ];
    const inWindow = (hours: number) => stamps.filter((row) => row.at.getTime() >= now.getTime() - hours * 3600000);
    const last7 = inWindow(24 * 7);
    const channel7d: FatigueCounts['channel7d'] = {};
    for (const row of last7) {
        const channel = (row.channel === 'push' ? 'portal' : row.channel) as FatigueChannel;
        channel7d[channel] = (channel7d[channel] ?? 0) + 1;
    }
    void salesChannelId;
    void policyScope;
    return {
        last24h: inWindow(24).length,
        last7d: last7.length,
        last30d: stamps.length,
        channel7d,
    };
}
export async function evaluateSubjectFatigue(em: EntityManager, scope: FatigueScope, input: {
    subjectEntityId: string;
    channel: FatigueChannel;
    priority: FatiguePriority;
    salesChannelId?: string | null;
    now: Date;
    campaignId?: string | null;
    runId?: string | null;
    persist?: boolean;
}): Promise<FatigueDecision & {
    slot: Date | null;
}> {
    const lockKey = `fatigue:${scope.tenantId}:${scope.organizationId}:${input.subjectEntityId}`;
    try {
        return await withPrimaryRead(() => withMarketingXactLock(em, lockKey, async (tx) => {
            const policyRow = await loadFatiguePolicy(tx, scope, input.salesChannelId);
            const policy = toEnginePolicy(policyRow);
            const counts = await countMarketingSends(tx, scope, input.subjectEntityId, input.now, input.salesChannelId, policyRow?.scope);
            const preference = await loadContactPreference(tx, scope, input.subjectEntityId);
            const decision = evaluateFatigue({
                policy,
                counts,
                channel: input.channel,
                priority: input.priority,
                preferenceMaxPerWeek: preference?.maxPerWeek ?? null,
                snoozed: Boolean((preference?.pausedUntil && preference.pausedUntil.getTime() > input.now.getTime())
                    || (preference?.snoozedUntil && preference.snoozedUntil.getTime() > input.now.getTime())),
            });
            const jitter = 5 + (Math.abs(hashCode(input.subjectEntityId)) % 11);
            const slot = decision.action === 'defer' && decision.deferHours
                ? nextFatigueSlot(input.now, Math.min(decision.deferHours, 24), jitter)
                : null;
            if (input.persist !== false) {
                tx.persist(tx.create(MarketingFatigueDecision, {
                    ...scope,
                    subjectEntityId: input.subjectEntityId,
                    campaignId: input.campaignId ?? null,
                    runId: input.runId ?? null,
                    channel: input.channel,
                    priority: input.priority,
                    action: decision.action,
                    reason: decision.reason,
                    deferredUntil: slot,
                    createdAt: input.now,
                }));
                if (decision.action === 'defer' && slot && input.runId && input.campaignId) {
                    const existing = await findOneWithDecryption(tx, MarketingRunWait, { ...scope, runId: input.runId, eventId: 'marketing_automation.fatigue.slot' }, undefined, scope);
                    if (!existing) {
                        tx.persist(tx.create(MarketingRunWait, {
                            ...scope,
                            runId: input.runId,
                            campaignId: input.campaignId,
                            subjectEntityId: input.subjectEntityId,
                            eventId: 'marketing_automation.fatigue.slot',
                            stepId: 'fatigue',
                            timeoutAt: slot,
                            status: 'waiting',
                        }));
                    }
                }
                await tx.flush();
                markPrimarySticky();
            }
            return { ...decision, slot };
        }));
    }
    catch (error) {
        if (isUniqueViolation(error) || isTransientLockDbError(error)) {
            return { action: 'skip', reason: 'concurrent_cap', deferHours: null, slot: null };
        }
        throw error;
    }
}
export function campaignPriority(definition: Record<string, unknown> | null | undefined): FatiguePriority {
    const sendPolicy = (definition?.sendPolicy ?? {}) as Record<string, unknown>;
    if (sendPolicy.transactional === true || sendPolicy.messageClass === 'transactional')
        return 'transactional';
    if (sendPolicy.messageClass === 'loyalty' || sendPolicy.messageClass === 'retention')
        return 'high';
    if (sendPolicy.messageClass === 'promo')
        return 'low';
    return inferPriority({
        loyalty: sendPolicy.messageClass === 'loyalty',
        retention: sendPolicy.messageClass === 'retention',
    });
}
function hashCode(value: string): number {
    let hash = 0;
    for (let i = 0; i < value.length; i += 1)
        hash = ((hash << 5) - hash) + value.charCodeAt(i);
    return hash;
}
export async function fatigueReport(em: EntityManager, scope: FatigueScope, now: Date) {
    const since = new Date(now.getTime() - 7 * 86400000);
    const decisions = await findWithDecryption(em, MarketingFatigueDecision, { ...scope, createdAt: { $gte: since } }, undefined, scope);
    const sent = await em.count(MarketingMessageSend, { ...scope, status: 'sent', sentAt: { $gte: since } });
    return {
        sent,
        deferred: decisions.filter((row) => row.action === 'defer').length,
        skipped: decisions.filter((row) => row.action === 'skip').length,
        decisions: decisions.slice(0, 100).map((row) => ({
            id: row.id,
            channel: row.channel,
            action: row.action,
            reason: row.reason,
            deferredUntil: row.deferredUntil?.toISOString() ?? null,
            createdAt: row.createdAt.toISOString(),
        })),
    };
}
export async function crmFatigueBudget(em: EntityManager, scope: FatigueScope, subjectEntityId: string, now: Date) {
    const policy = toEnginePolicy(await loadFatiguePolicy(em, scope));
    const counts = await countMarketingSends(em, scope, subjectEntityId, now);
    return {
        enabled: policy.enabled,
        used7d: counts.last7d,
        max7d: policy.max7d,
        used24h: counts.last24h,
        max24h: policy.max24h,
        email: counts.channel7d.email ?? 0,
        sms: counts.channel7d.sms ?? 0,
        portal: counts.channel7d.portal ?? 0,
    };
}
