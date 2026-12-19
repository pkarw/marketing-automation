import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingCampaign, MarketingLoyaltyAccount, MarketingMessageSend, MarketingMessageSendEvent, MarketingSunsetPolicy, MarketingSunsetState, } from "../data/entities.js";
import { DEFAULT_SUNSET, contactIsInactive, isAppleMppOpen, sunsetExempt } from "./engine/sunset.js";
import { recordConsent } from "./consent.js";
import { subjectHasOpenDeal } from "./crm/deal-read.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
type Scope = {
    tenantId: string;
    organizationId: string;
};
export async function loadSunsetPolicy(em: EntityManager, scope: Scope, salesChannelId?: string | null) {
    const existing = await findOneWithDecryption(em, MarketingSunsetPolicy, { ...scope, salesChannelId: salesChannelId ?? null }, undefined, scope);
    if (existing)
        return existing;
    const created = em.create(MarketingSunsetPolicy, {
        ...scope,
        salesChannelId: salesChannelId ?? null,
        ...DEFAULT_SUNSET,
        winbackCampaignId: null,
    });
    em.persist(created);
    await em.flush();
    return created;
}
export async function saveSunsetPolicy(em: EntityManager, scope: Scope, patch: Partial<{
    enabled: boolean;
    inactiveDays: number;
    minCampaigns: number;
    ignoreAppleMpp: boolean;
    excludeRecentBuyersDays: number;
    excludeVip: boolean;
    excludeOpenDeal: boolean;
    winbackCampaignId: string | null;
    winbackDays: number;
    afterWinback: 'suppress' | 'keep';
    salesChannelId: string | null;
}>) {
    const row = await loadSunsetPolicy(em, scope, patch.salesChannelId);
    if (typeof patch.enabled === 'boolean')
        row.enabled = patch.enabled;
    if (typeof patch.inactiveDays === 'number')
        row.inactiveDays = patch.inactiveDays;
    if (typeof patch.minCampaigns === 'number')
        row.minCampaigns = patch.minCampaigns;
    if (typeof patch.ignoreAppleMpp === 'boolean')
        row.ignoreAppleMpp = patch.ignoreAppleMpp;
    if (typeof patch.excludeRecentBuyersDays === 'number')
        row.excludeRecentBuyersDays = patch.excludeRecentBuyersDays;
    if (typeof patch.excludeVip === 'boolean')
        row.excludeVip = patch.excludeVip;
    if (typeof patch.excludeOpenDeal === 'boolean')
        row.excludeOpenDeal = patch.excludeOpenDeal;
    if (patch.winbackCampaignId !== undefined)
        row.winbackCampaignId = patch.winbackCampaignId;
    if (typeof patch.winbackDays === 'number')
        row.winbackDays = patch.winbackDays;
    if (patch.afterWinback)
        row.afterWinback = patch.afterWinback;
    await em.flush();
    return row;
}
async function engagementFor(em: EntityManager, scope: Scope, subjectEntityId: string, ignoreMpp: boolean) {
    const sends = await findWithDecryption(em, MarketingMessageSend, { ...scope, subjectEntityId, status: 'sent' }, { orderBy: { sentAt: 'DESC' }, limit: 50 }, scope);
    const sendIds = sends.map((send) => send.id);
    const events = sendIds.length
        ? await findWithDecryption(em, MarketingMessageSendEvent, { ...scope, sendId: { $in: sendIds } }, undefined, scope)
        : [];
    const lastClick = events.filter((event) => event.type === 'clicked').sort((a, b) => b.occurredAt.getTime() - a.occurredAt.getTime())[0];
    const opens = events.filter((event) => event.type === 'opened');
    let lastOpenAt: Date | null = null;
    let lastOpenWasMpp = false;
    for (const open of opens) {
        const send = sends.find((row) => row.id === open.sendId);
        const mpp = ignoreMpp && isAppleMppOpen({ deliveredAt: send?.sentAt ?? null, openedAt: open.occurredAt });
        if (mpp)
            continue;
        if (!lastOpenAt || open.occurredAt > lastOpenAt) {
            lastOpenAt = open.occurredAt;
            lastOpenWasMpp = false;
        }
    }
    if (!lastOpenAt && opens[0] && ignoreMpp) {
        lastOpenAt = opens[0].occurredAt;
        lastOpenWasMpp = true;
    }
    return {
        lastClickAt: lastClick?.occurredAt ?? null,
        lastOpenAt,
        lastOpenWasMpp,
        campaignsSent: new Set(sends.map((send) => send.campaignId).filter(Boolean)).size,
    };
}
export async function previewSunsetImpact(em: EntityManager, scope: Scope, now: Date) {
    const policy = await loadSunsetPolicy(em, scope);
    const subjects = await em.execute(`select distinct subject_entity_id from marketing_message_sends
      where tenant_id = ? and organization_id = ? and subject_entity_id is not null
      limit 2000`, [scope.tenantId, scope.organizationId]) as Array<{
        subject_entity_id: string;
    }>;
    let matched = 0;
    const sample: string[] = [];
    for (const row of subjects) {
        const engagement = await engagementFor(em, scope, row.subject_entity_id, policy.ignoreAppleMpp);
        const loyalty = await findOneWithDecryption(em, MarketingLoyaltyAccount, { ...scope, subjectEntityId: row.subject_entity_id }, undefined, scope);
        const openDeal = policy.excludeOpenDeal ? await subjectHasOpenDeal(em, row.subject_entity_id, scope).catch(() => false) : false;
        if (sunsetExempt({
            lastPurchaseAt: null,
            vip: Boolean(loyalty?.tierKey && loyalty.tierKey !== 'base'),
            openDeal,
            now,
            policy,
        }))
            continue;
        if (!contactIsInactive({
            lastClickAt: engagement.lastClickAt,
            lastPurchaseAt: null,
            lastOpenAt: engagement.lastOpenAt,
            lastOpenWasMpp: engagement.lastOpenWasMpp,
            campaignsSent: engagement.campaignsSent,
            now,
            policy,
        }))
            continue;
        matched += 1;
        if (sample.length < 8)
            sample.push(row.subject_entity_id);
    }
    policy.lastPreviewCount = matched;
    await em.flush();
    return { matched, sample, base: subjects.length };
}
export async function evaluateSunset(em: EntityManager, scope: Scope, now: Date) {
    const policy = await loadSunsetPolicy(em, scope);
    if (!policy.enabled)
        return { started: 0, suppressed: 0 };
    const preview = await previewSunsetImpact(em, scope, now);
    let started = 0;
    let suppressed = 0;
    for (const subjectEntityId of preview.sample.length ? preview.sample : []) {
        let state = await findOneWithDecryption(em, MarketingSunsetState, { ...scope, subjectEntityId }, undefined, scope);
        if (!state) {
            state = em.create(MarketingSunsetState, { ...scope, subjectEntityId, status: 'watching' });
            em.persist(state);
        }
        if (state.status === 'watching' && policy.winbackCampaignId) {
            state.status = 'winback';
            state.winbackStartedAt = now;
            started += 1;
        }
        else if (state.status === 'winback' && state.winbackStartedAt) {
            const elapsed = now.getTime() - state.winbackStartedAt.getTime();
            if (elapsed >= policy.winbackDays * 86400000 && policy.afterWinback === 'suppress') {
                await recordConsent(em, {
                    scope,
                    subjectEntityId,
                    channel: 'email',
                    state: 'unsubscribed',
                    reason: 'sunset',
                    source: 'operator',
                    now,
                });
                state.status = 'suppressed';
                suppressed += 1;
            }
        }
    }
    await em.flush();
    return { started, suppressed, matched: preview.matched };
}
export async function listWinbackCampaigns(em: EntityManager, scope: Scope) {
    const rows = await findWithDecryption(em, MarketingCampaign, { ...scope, deletedAt: null }, { orderBy: { name: 'ASC' }, limit: 100 }, scope);
    return rows.map((row) => ({ id: row.id, name: row.name }));
}
