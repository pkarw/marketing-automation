import { UniqueConstraintViolationException } from "@mikro-orm/core";
import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingConsent, MarketingConsentEvent } from "../data/entities.js";
import type { SubjectScope } from "./subject-document.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { isUniqueViolation } from "@open-mercato/shared/lib/db/pg-errors";
import { markPrimarySticky, withMarketingXactLock } from "./concurrency.js";
/**
 * Marketing consent: whether this customer wants messages on this channel.
 *
 * The gate is read on every send, so it is one indexed row rather than an aggregate. The audit trail is a
 * second, append-only table — see the entity docblocks for why the two are separate.
 */
export type ConsentChannel = MarketingConsent['channel'];
export type ConsentState = MarketingConsent['state'];
export type ConsentSource = MarketingConsent['source'];
/**
 * What an absent record meant on v0.1.0, and what an upgraded tenant keeps until they change it.
 *
 * New installations default to strict opt-in (`false`) via `lib/consent-policy.ts`. This constant stays
 * `true` so a caller that has not loaded the tenant policy — and the historical unit test of that
 * default — still describe the v0.1 behaviour. The send path does not use the constant: it passes the
 * resolved per-tenant value. Treating silence as refusal on an existing shop, with no migration, would
 * disable every campaign the moment the release shipped.
 */
export const UNRECORDED_CONSENT_ALLOWS_SENDING = true;
export async function loadConsentState(em: EntityManager, subjectEntityId: string, scope: SubjectScope, channel: ConsentChannel): Promise<ConsentState | null> {
    const record = await findOneWithDecryption(em, MarketingConsent, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        subjectEntityId,
        channel,
    }, undefined, { tenantId: scope.tenantId, organizationId: scope.organizationId });
    return record?.state ?? null;
}
/** True when a message on this channel must NOT go out. */
export async function isSuppressedByConsent(em: EntityManager, subjectEntityId: string, scope: SubjectScope, channel: ConsentChannel, 
/**
 * The tenant's answer for a missing row. Omitted, the historical permissive default applies — the
 * send path always passes the resolved policy instead of relying on that omission.
 */
policy?: {
    unrecordedAllowsSending?: boolean;
}): Promise<boolean> {
    const state = await loadConsentState(em, subjectEntityId, scope, channel);
    const unrecordedAllows = policy?.unrecordedAllowsSending ?? UNRECORDED_CONSENT_ALLOWS_SENDING;
    if (state === null)
        return !unrecordedAllows;
    return state === 'unsubscribed';
}
export type ConsentChange = {
    scope: SubjectScope;
    subjectEntityId: string;
    channel: ConsentChannel;
    state: ConsentState;
    reason?: string | null;
    source: ConsentSource;
    campaignId?: string | null;
    now: Date;
};
/**
 * Records a consent decision: the current state, and the history entry.
 *
 * Idempotent by state: re-recording the same answer updates the row's timestamp and still appends an
 * event, because "they clicked unsubscribe again" is a fact about what happened and a trail that silently
 * drops repeats cannot answer when a customer actually acted.
 */
export async function recordConsent(em: EntityManager, change: ConsentChange): Promise<ConsentState> {
    return withMarketingXactLock(em, `consent:${change.scope.tenantId}:${change.scope.organizationId}:${change.subjectEntityId}:${change.channel}`, (tx) => recordConsentLocked(tx, change));
}
async function recordConsentLocked(em: EntityManager, change: ConsentChange): Promise<ConsentState> {
    const existing = await findOneWithDecryption(em, MarketingConsent, {
        tenantId: change.scope.tenantId,
        organizationId: change.scope.organizationId,
        subjectEntityId: change.subjectEntityId,
        channel: change.channel,
    }, undefined, { tenantId: change.scope.tenantId, organizationId: change.scope.organizationId });
    if (existing) {
        existing.state = change.state;
        existing.reason = change.reason ?? null;
        existing.source = change.source;
    }
    else {
        em.persist(em.create(MarketingConsent, {
            tenantId: change.scope.tenantId,
            organizationId: change.scope.organizationId,
            subjectEntityId: change.subjectEntityId,
            channel: change.channel,
            state: change.state,
            reason: change.reason ?? null,
            source: change.source,
        }));
    }
    em.persist(em.create(MarketingConsentEvent, {
        tenantId: change.scope.tenantId,
        organizationId: change.scope.organizationId,
        subjectEntityId: change.subjectEntityId,
        channel: change.channel,
        state: change.state,
        reason: change.reason ?? null,
        source: change.source,
        campaignId: change.campaignId ?? null,
        occurredAt: change.now,
    }));
    try {
        await em.flush();
    }
    catch (error) {
        /**
         * Losing the insert race is the unique index doing its job — but the losing DECISION still has to land.
         *
         * Two near-simultaneous writes are routine rather than exotic: an RFC 8058 client posts one-click while the
         * person also presses the button on the confirmation page. Both read no row, both insert, one loses. Without
         * any handling the endpoint answered 500 "you may still be subscribed" to somebody who had just been
         * unsubscribed, which is the worst thing this module can say.
         *
         * The earlier fix swallowed the violation on the grounds that "the other writer recorded the same
         * decision". That holds when both carry the same state and not otherwise: a one-click `unsubscribed` racing
         * somebody pressing "start receiving them again" are two different answers, and the loser vanished —
         * state and audit event both — leaving whichever won rather than whichever the person meant last.
         *
         * So the loser retries as an UPDATE, which cannot collide, and re-appends its event so the trail keeps both
         * decisions in the order they arrived. A second failure is a real one and propagates.
         */
        if (!(error instanceof UniqueConstraintViolationException) && !isUniqueViolation(error))
            throw error;
        em.clear();
        const winner = await findOneWithDecryption(em, MarketingConsent, {
            tenantId: change.scope.tenantId,
            organizationId: change.scope.organizationId,
            subjectEntityId: change.subjectEntityId,
            channel: change.channel,
        }, undefined, { tenantId: change.scope.tenantId, organizationId: change.scope.organizationId });
        // Gone between the violation and this read: nothing to update, and re-inserting would race again.
        if (!winner)
            throw error;
        winner.state = change.state;
        winner.reason = change.reason ?? null;
        winner.source = change.source;
        em.persist(em.create(MarketingConsentEvent, {
            tenantId: change.scope.tenantId,
            organizationId: change.scope.organizationId,
            subjectEntityId: change.subjectEntityId,
            channel: change.channel,
            state: change.state,
            reason: change.reason ?? null,
            source: change.source,
            campaignId: change.campaignId ?? null,
            occurredAt: change.now,
        }));
        await em.flush();
    }
    markPrimarySticky();
    return change.state;
}
