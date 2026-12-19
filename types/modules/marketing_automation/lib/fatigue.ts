import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingFatigueDecision, MarketingFatiguePolicy, MarketingMessageSend, MarketingRunWait, } from "../data/entities.js";
import { DEFAULT_FATIGUE_POLICY, evaluateFatigue, inferPriority, nextFatigueSlot, type FatigueChannel, type FatigueCounts, type FatigueDecision, type FatiguePolicy, type FatiguePriority, } from "./engine/fatigue.js";
import { loadContactPreference } from "./preferences.js";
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
        const branded = await em.findOne(MarketingFatiguePolicy, { ...scope, salesChannelId });
        if (branded?.scope === 'sales_channel')
            return branded;
    }
    return em.findOne(MarketingFatiguePolicy, { ...scope, salesChannelId: null });
}
export async function countMarketingSends(em: EntityManager, scope: FatigueScope, subjectEntityId: string, now: Date, salesChannelId?: string | null, policyScope?: 'tenant' | 'sales_channel'): Promise<FatigueCounts> {
    const since30 = new Date(now.getTime() - 30 * 86400000);
    const rows = await em.find(MarketingMessageSend, {
        ...scope,
        subjectEntityId,
        status: { $in: ['sent', 'reserved'] },
        sentAt: { $gte: since30 },
    });
    const marketing = rows.filter((row) => MARKETING_CHANNELS.includes(row.channel as FatigueChannel) || row.channel === 'email' || row.channel === 'sms' || row.channel === 'push');
    const inWindow = (hours: number) => marketing.filter((row) => row.sentAt.getTime() >= now.getTime() - hours * 3600000);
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
        last30d: marketing.length,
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
    const policyRow = await loadFatiguePolicy(em, scope, input.salesChannelId);
    const policy = toEnginePolicy(policyRow);
    const counts = await countMarketingSends(em, scope, input.subjectEntityId, input.now, input.salesChannelId, policyRow?.scope);
    const preference = await loadContactPreference(em, scope, input.subjectEntityId);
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
    if (input.persist !== false && decision.action !== 'allow') {
        em.persist(em.create(MarketingFatigueDecision, {
            ...scope,
            subjectEntityId: input.subjectEntityId,
            campaignId: input.campaignId ?? null,
            runId: input.runId ?? null,
            channel: input.channel,
            priority: input.priority,
            action: decision.action,
            reason: decision.reason,
            deferredUntil: slot,
        }));
        if (decision.action === 'defer' && slot && input.runId && input.campaignId) {
            const existing = await em.findOne(MarketingRunWait, { ...scope, runId: input.runId, eventId: 'marketing_automation.fatigue.slot' });
            if (!existing) {
                em.persist(em.create(MarketingRunWait, {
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
        await em.flush();
    }
    return { ...decision, slot };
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
    const decisions = await em.find(MarketingFatigueDecision, { ...scope, createdAt: { $gte: since } });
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
