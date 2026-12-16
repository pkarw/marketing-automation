import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingConsent, MarketingConsentEvent, MarketingContactPreference, MarketingSubjectErasure, } from "../data/entities.js";
import type { MarketingScope } from "./scope.js";
/**
 * Silence means permitted by default because the platform has no global opt-in model.
 * Installations requiring opt-in import consent decisions with `source: 'import'`.
 */
export const UNRECORDED_CONSENT_ALLOWS_SENDING = true;
export async function isErasedSubject(em: EntityManager, scope: MarketingScope, subjectEntityId: string): Promise<boolean> {
    const existing = await em.findOne(MarketingSubjectErasure, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        subjectEntityId,
    });
    return Boolean(existing);
}
export async function isSuppressedByConsent(em: EntityManager, scope: MarketingScope, subjectEntityId: string, channel: 'email' | 'sms' | 'push'): Promise<boolean> {
    const consent = await em.findOne(MarketingConsent, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        subjectEntityId,
        channel,
    });
    if (!consent)
        return !UNRECORDED_CONSENT_ALLOWS_SENDING;
    return consent.state === 'unsubscribed';
}
export async function recordConsentDecision(em: EntityManager, scope: MarketingScope, input: {
    subjectEntityId: string;
    channel: 'email' | 'sms' | 'push';
    state: 'subscribed' | 'unsubscribed';
    reason?: string | null;
    source: 'customer' | 'operator' | 'import';
    campaignId?: string | null;
}): Promise<{
    consent: MarketingConsent;
    event: MarketingConsentEvent;
}> {
    const now = new Date();
    let consent = await em.findOne(MarketingConsent, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        subjectEntityId: input.subjectEntityId,
        channel: input.channel,
    });
    if (consent) {
        consent.state = input.state;
        consent.reason = input.reason ?? null;
        consent.source = input.source;
        consent.updatedAt = now;
    }
    else {
        consent = em.create(MarketingConsent, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            subjectEntityId: input.subjectEntityId,
            channel: input.channel,
            state: input.state,
            reason: input.reason ?? null,
            source: input.source,
            createdAt: now,
            updatedAt: now,
        });
    }
    const event = em.create(MarketingConsentEvent, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        subjectEntityId: input.subjectEntityId,
        channel: input.channel,
        state: input.state,
        reason: input.reason ?? null,
        source: input.source,
        campaignId: input.campaignId ?? null,
        occurredAt: now,
    });
    em.persist([consent, event]);
    await em.flush();
    return { consent, event };
}
export async function loadContactPreference(em: EntityManager, scope: MarketingScope, subjectEntityId: string): Promise<MarketingContactPreference | null> {
    return em.findOne(MarketingContactPreference, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        subjectEntityId,
    });
}
export async function upsertContactPreference(em: EntityManager, scope: MarketingScope, input: {
    subjectEntityId: string;
    maxPerWeek?: number | null;
    pausedUntil?: Date | null;
    locale?: string | null;
    source: string;
}): Promise<MarketingContactPreference> {
    const now = new Date();
    let pref = await loadContactPreference(em, scope, input.subjectEntityId);
    if (pref) {
        if (input.maxPerWeek !== undefined)
            pref.maxPerWeek = input.maxPerWeek;
        if (input.pausedUntil !== undefined)
            pref.pausedUntil = input.pausedUntil;
        if (input.locale !== undefined)
            pref.locale = input.locale;
        pref.source = input.source;
        pref.updatedAt = now;
    }
    else {
        pref = em.create(MarketingContactPreference, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            subjectEntityId: input.subjectEntityId,
            maxPerWeek: input.maxPerWeek ?? null,
            pausedUntil: input.pausedUntil ?? null,
            locale: input.locale ?? null,
            source: input.source,
            createdAt: now,
            updatedAt: now,
        });
        em.persist(pref);
    }
    await em.flush();
    return pref;
}
