import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { withMarketingXactLock } from "./concurrency.js";
import { MarketingCampaignRun, MarketingConsent, MarketingDispatchDeadLetter, MarketingConsentEvent, MarketingContactPreference, MarketingCustomerScoreEntry, MarketingInboundRequest, MarketingSubjectErasure, MarketingMessageSend, MarketingMessageSendEvent, MarketingProductWatch, MarketingReferralCode, MarketingReferralRedemption, MarketingSurveyPrompt, MarketingEmailIndex, MarketingRunWait, MarketingStaticListMember, } from "../data/entities.js";
/**
 * The subject's own data, in a shape a person can read.
 *
 * Curated rather than dumped: the stored rows carry internal ids, claim tokens and a context blob that
 * mean nothing to the person and would leak how the engine works. What is included is what the data
 * actually SAYS about them — what they consented to, what we scored them, which campaigns they entered,
 * what we sent, and what they did with it.
 */
export async function exportSubjectData(em, subjectEntityId, scope, now) {
    const where = { tenantId: scope.tenantId, organizationId: scope.organizationId, subjectEntityId };
    const [consent, consentHistory, scoreEntries, runs, messages, surveyAnswers, preference, productWatches, referralCode, referralsMade, referredBy, erasure, deadLetters, inboundRequests,] = await Promise.all([
        findWithDecryption(em, MarketingConsent, where, undefined, scope),
        findWithDecryption(em, MarketingConsentEvent, where, { orderBy: { occurredAt: 'DESC' } }, scope),
        findWithDecryption(em, MarketingCustomerScoreEntry, where, { orderBy: { occurredAt: 'DESC' } }, scope),
        findWithDecryption(em, MarketingCampaignRun, where, { orderBy: { startedAt: 'DESC' } }, scope),
        findWithDecryption(em, MarketingMessageSend, where, { orderBy: { sentAt: 'DESC' } }, scope),
        findWithDecryption(em, MarketingSurveyPrompt, where, { orderBy: { askedAt: 'DESC' } }, scope),
        findOneWithDecryption(em, MarketingContactPreference, where, undefined, scope),
        findWithDecryption(em, MarketingProductWatch, { ...where, deletedAt: null }, { orderBy: { createdAt: 'DESC' } }, scope),
        findOneWithDecryption(em, MarketingReferralCode, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            referrerEntityId: subjectEntityId,
            deletedAt: null,
        }, undefined, { tenantId: scope.tenantId, organizationId: scope.organizationId }),
        findWithDecryption(em, MarketingReferralRedemption, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            referrerEntityId: subjectEntityId,
        }, { orderBy: { createdAt: 'DESC' } }, { tenantId: scope.tenantId, organizationId: scope.organizationId }),
        findOneWithDecryption(em, MarketingReferralRedemption, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            referredEntityId: subjectEntityId,
        }, undefined, { tenantId: scope.tenantId, organizationId: scope.organizationId }),
        findOneWithDecryption(em, MarketingSubjectErasure, where, undefined, scope),
        /**
         * Matched on the uuid appearing anywhere in the payload, for the same reason erasure is.
         *
         * The subject's id arrives under a different key for every trigger, and a dead letter is the raw
         * payload with no shape this module imposed. A uuid is unique, so the match cannot reach somebody
         * else's row; the null-scope branch covers the dead letters the dispatcher records when it could not
         * resolve a scope, which are the ones most likely to hold an unparsed payload.
         */
        findWithDecryption(em, MarketingDispatchDeadLetter, {
            $and: [
                { $or: [{ tenantId: scope.tenantId }, { tenantId: null }] },
                { $or: [{ organizationId: scope.organizationId }, { organizationId: null }] },
            ],
        }, { orderBy: { createdAt: 'DESC' } }, scope).then((rows) => rows.filter((row) => JSON.stringify(row.payload ?? {}).includes(subjectEntityId))),
        // `body` is encrypted at rest (the same fix that closed the gap it used to sit outside of) — read through
        // the decrypting helper, or a subject access request would hand back ciphertext instead of what arrived.
        findWithDecryption(em, MarketingInboundRequest, where, { orderBy: { receivedAt: 'DESC' } }, scope),
    ]);
    // Engagement is keyed to the send, not the person, so it is reached through this subject's runs — the
    // same indirection the event table was designed around.
    const runIds = runs.map((run) => run.id);
    const engagement = runIds.length
        ? await findWithDecryption(em, MarketingMessageSendEvent, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            runId: { $in: runIds },
        }, { orderBy: { occurredAt: 'DESC' } }, { tenantId: scope.tenantId, organizationId: scope.organizationId })
        : [];
    return {
        subjectEntityId,
        exportedAt: now.toISOString(),
        consent: consent.map((row) => ({
            channel: row.channel,
            state: row.state,
            reason: row.reason ?? null,
            source: row.source,
            updatedAt: row.updatedAt.toISOString(),
        })),
        consentHistory: consentHistory.map((row) => ({
            channel: row.channel,
            state: row.state,
            reason: row.reason ?? null,
            source: row.source,
            occurredAt: row.occurredAt.toISOString(),
        })),
        scoreEntries: scoreEntries.map((row) => ({
            points: row.points,
            reason: row.reason ?? null,
            source: row.source,
            occurredAt: row.occurredAt.toISOString(),
        })),
        runs: runs.map((row) => ({
            campaignId: row.campaignId,
            triggerEventId: row.triggerEventId,
            status: row.status,
            startedAt: row.startedAt.toISOString(),
            completedAt: row.completedAt ? row.completedAt.toISOString() : null,
            triggerContext: (row.triggerContext ?? {}),
        })),
        messages: messages.map((row) => ({
            campaignId: row.campaignId ?? null,
            channel: row.channel,
            status: row.status,
            suppressionReason: row.suppressionReason ?? null,
            sentAt: row.sentAt.toISOString(),
        })),
        engagement: engagement.map((row) => ({
            campaignId: row.campaignId,
            type: row.type,
            linkUrl: row.linkUrl ?? null,
            occurredAt: row.occurredAt.toISOString(),
        })),
        surveyAnswers: surveyAnswers.map((row) => ({
            question: row.question,
            score: row.score ?? null,
            comment: row.comment ?? null,
            askedAt: row.askedAt.toISOString(),
            answeredAt: row.answeredAt ? row.answeredAt.toISOString() : null,
        })),
        preference: preference
            ? {
                maxPerWeek: preference.maxPerWeek ?? null,
                pausedUntil: preference.pausedUntil ? preference.pausedUntil.toISOString() : null,
                locale: preference.locale ?? null,
            }
            : null,
        productWatches: productWatches.map((row) => ({
            sku: row.sku,
            currencyCode: row.currencyCode,
            watchedPriceGross: row.watchedPriceGross ?? null,
            notifiedAt: row.notifiedAt ? row.notifiedAt.toISOString() : null,
        })),
        referralCode: referralCode?.code ?? null,
        referralsMade: referralsMade.map((row) => ({
            status: row.status,
            orderTotal: row.orderTotal ?? null,
            createdAt: row.createdAt.toISOString(),
            convertedAt: row.convertedAt ? row.convertedAt.toISOString() : null,
        })),
        // Who referred THEM is a fact about them, but the other person's id is not theirs to receive.
        referredBy: referredBy ? { status: referredBy.status, createdAt: referredBy.createdAt.toISOString() } : null,
        undeliveredPayloads: deadLetters.map((row) => ({
            source: row.source,
            eventId: row.eventId ?? null,
            payload: row.payload,
            error: row.error,
            createdAt: row.createdAt.toISOString(),
        })),
        inboundRequests: inboundRequests.map((row) => ({
            hookId: row.hookId,
            outcome: row.outcome,
            body: row.body ?? null,
            receivedAt: row.receivedAt.toISOString(),
        })),
        erasedAt: erasure ? erasure.erasedAt.toISOString() : null,
    };
}
/**
 * Forgets the person while keeping the arithmetic true.
 *
 * **The decision: unlink, do not delete.** The subject link is nulled on every row and the rows stay.
 * Two reasons, and the second is the one that decides it:
 *
 *  1. With the free-form columns handled, a row with no subject id identifies nobody — which is what
 *     erasure has to achieve. This module's own columns were designed to hold no name, address or phone
 *     number, but three places take text it does not control and they are cleared explicitly rather than
 *     assumed empty: the run's `trigger_context` (an inbound hook puts whatever a partner sent in there), a
 *     send event's `link_url` (an author may interpolate `{{customer.email}}` into a link), and a dead
 *     letter's raw payload. The earlier version of this reasoning asserted the columns held nothing
 *     identifying and stopped there, which was true of the schema and not of what goes into it.
 *
 *     `trigger_context` is nulled rather than emptied, and it is a column rather than a jsonb key because it
 *     is encrypted at rest — which is also why this statement no longer touches a `trigger` key inside
 *     `context`: there is not one any more.
 *  2. Deleting them would silently rewrite history. A campaign that reported 4,000 sends last quarter
 *     would start reporting 3,850, and every number an operator wrote down would quietly stop matching.
 *     Erasure is a duty to one person; falsifying an audit trail is a harm to everybody else.
 *
 * **Two tables are DELETED rather than unlinked**, and the same principle is why. A contact preference and a
 * product watch are not history — they are standing instructions ("pause me until March", "tell me when this
 * SKU gets cheaper"). Nothing aggregates over them, so unlinking would preserve no total; it would just leave
 * an instruction with nobody behind it, which is a row that can still cause a message to be composed. An
 * instruction from a person who has asked to be forgotten has to stop existing, not become anonymous.
 *
 * **Consent records are KEPT, with the subject id.** This looks like the opposite of erasure and is the
 * standard, expected practice: forgetting that somebody unsubscribed is how they get mailed again, which
 * is the exact harm they acted to prevent. Once the platform erases the customer row itself, the uuid on
 * the consent record points at nothing and identifies nobody, while still suppressing that id forever.
 */
export async function eraseSubjectData(em, subjectEntityId, scope, now) {
    /**
     * All of it, or none of it.
     *
     * Erasure is nine statements across seven tables and it RETURNS A REPORT that somebody keeps — the answer to
     * a legal request. Without a transaction a failure halfway leaves the person erased from the runs and still
     * named in the survey answers and the referral graph, and the caller gets an error rather than the report, so
     * nothing records how far it got. The next attempt then reports smaller numbers than it actually changed,
     * because the first four statements have nothing left to do.
     *
     * One transaction makes the report true by construction: every number in it describes committed state.
     */
    return withMarketingXactLock(em, `gdpr:${scope.tenantId}:${scope.organizationId}:${subjectEntityId}`, (tx) => eraseWithin(tx, subjectEntityId, scope, now));
}
async function eraseWithin(em, subjectEntityId, scope, now) {
    const scoped = { tenantId: scope.tenantId, organizationId: scope.organizationId, subjectEntityId };
    /**
     * The free-form columns go first, while the rows still carry the link they are found BY.
     *
     * Everything below nulls `subject_entity_id`, so a statement that needs to locate this person's rows
     * has to run before that happens. Getting the order wrong does not fail — it silently erases nothing.
     */
    /**
     * A click URL is author-written and interpolated, so it can carry the address it was built for.
     *
     * `{{customer.email}}` in a tracked link is a supported thing for an author to write, and the click
     * is recorded with the URL it actually went to. Found through `run_id`, which every send event has,
     * because the sends' own subject link is nulled two statements from here.
     */
    const linkUrls = await em.execute(`update marketing_message_send_events
        set link_url = null
      where tenant_id = ? and organization_id = ?
        and link_url is not null
        and run_id in (
          select id from marketing_campaign_runs
           where tenant_id = ? and organization_id = ? and subject_entity_id = ?
        )`, [scope.tenantId, scope.organizationId, scope.tenantId, scope.organizationId, subjectEntityId]);
    /**
     * Dead letters are deleted outright, which is the one place here that does delete.
     *
     * They hold the RAW platform or partner payload that could not be dispatched — an inbound hook can put
     * a first name, a phone number and anything else a partner chose to send in there, and unlike the run
     * context there is no shape to null one key of. There is also nothing to keep: a dead letter has no
     * replay path, so it is a failed delivery nobody can act on, and the arithmetic no report depends on.
     *
     * Matched on the uuid appearing anywhere in the payload, because the subject's id arrives under a
     * different key for every trigger (`id`, `entityId`, `customerId`, a partner's own spelling). A uuid is
     * unique, so the match cannot catch somebody else's row. The null-scope branch is deliberate: the
     * dispatcher records a dead letter even when it could not resolve a scope, and those are exactly the
     * rows most likely to carry an unparsed payload.
     */
    const deadLettersDeleted = await em.execute(`delete from marketing_dispatch_dead_letters
      where (tenant_id = ? or tenant_id is null)
        and (organization_id = ? or organization_id is null)
        and payload::text like ?`, [scope.tenantId, scope.organizationId, `%${subjectEntityId}%`]);
    /**
     * The inbound request log: DELETED, not unlinked, and the only table here where that is forced rather than
     * chosen. Nulling `subject_entity_id` would leave the address sitting in `body`, so the row would still name
     * the person it was supposed to forget. Nothing aggregates over this table, so deleting preserves no total —
     * the reason contact preferences and product watches are deleted too.
     *
     * Matched on the link, not on the uuid appearing in the body: `body::text like ?` only ever matched a
     * PLAINTEXT uuid, and `encryption.ts` puts `body` in this module's default encryption map, so the column
     * holds ciphertext — the pattern cannot match it, encrypted or not, and keeping the term would just be a
     * predicate that always loses. The erasure here is scoped to rows the link already resolved.
     *
     * **Known residue:** a request that identified somebody by EMAIL and matched no customer, or named them
     * only inside the (now encrypted) body, carries no resolvable link and survives here. It ages out within
     * `INBOUND_REQUEST_RETENTION_DAYS`, which is why that window is a week rather than the thirty days the
     * redacted logs get. Closing it properly would mean passing the person's addresses into erasure and running
     * a text match on them, which puts a plaintext address into a query in order to remove one.
     */
    const inboundRequestsDeleted = await em.execute(`delete from marketing_inbound_requests
      where tenant_id = ? and organization_id = ?
        and subject_entity_id = ?`, [scope.tenantId, scope.organizationId, subjectEntityId]);
    /**
     * Encrypted entities are loaded, mutated and flushed so `TenantDataEncryptionSubscriber`
     * recomputes hashes and ciphertext. `nativeUpdate` writes around that subscriber and
     * leaves a stale `normalizedEmailHash` / `triggerContext` behind.
     */
    const runRows = await findWithDecryption(em, MarketingCampaignRun, scoped, undefined, scope);
    for (const run of runRows) {
        run.subjectEntityId = null;
        run.triggerContext = null;
        if (run.context && typeof run.context === 'object') {
            run.context = { ...run.context, subjectEntityId: null };
        }
    }
    const runs = runRows.length;
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const messages = await em.nativeUpdate(MarketingMessageSend, scoped, { subjectEntityId: null });
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const scoreEntries = await em.nativeUpdate(MarketingCustomerScoreEntry, scoped, { subjectEntityId: null });
    /**
     * The run context carries the subject id as a scalar too.
     *
     * Nulling the column and leaving the jsonb would be erasure in name only — the id would still be there,
     * one key deeper, which is exactly where nobody looks.
     */
    /**
     * `em.execute`, never `em.getConnection().execute` — the difference is the whole erasure.
     *
     * The connection form takes a fresh connection from the pool, so the statement runs OUTSIDE the transaction
     * the caller opened. Two things then go wrong and the second one is fatal. The insert below would be
     * committed on its own, so a failure afterwards would leave a person marked erased whose rows were rolled
     * back — the opposite of what the transaction is for. And this statement writes the very table the
     * transaction has already locked two statements earlier, so it waits for a transaction that is waiting for
     * it: the request hangs until something times out, with no error and nothing erased.
     *
     * It was reproducible on any customer at all, took 40 seconds to say nothing, and the erase button on the
     * customer profile simply never came back. `em.execute` uses the current transaction context.
     */
    await em.execute(`update marketing_campaign_runs
        set context = jsonb_set(context, '{subjectEntityId}', 'null'::jsonb),
            trigger_context = null
      where tenant_id = ? and organization_id = ?
        and context ->> 'subjectEntityId' = ?`, [scope.tenantId, scope.organizationId, subjectEntityId]);
    /**
     * A survey answer keeps its score and loses its words.
     *
     * The score is an aggregate an operator has reported on — an NPS average that changed after an erasure would
     * be the same falsified audit trail the runs and sends avoid. The COMMENT is different: it is free text the
     * person wrote themselves, so it is the one field here that can contain anything at all, including their own
     * name. It goes.
     *
     * This is also the row that made the omission operational rather than paperwork: `set-resolver.ts` narrows
     * audiences on `marketing_survey_prompts.subject_entity_id`, so while the id stayed an erased person was
     * still produced as a candidate for every `survey.nps <= 6` campaign.
     */
    const surveyRows = await findWithDecryption(em, MarketingSurveyPrompt, scoped, undefined, scope);
    for (const prompt of surveyRows) {
        prompt.subjectEntityId = null;
        prompt.comment = null;
    }
    const surveyAnswers = surveyRows.length;
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const preferencesDeleted = await em.nativeDelete(MarketingContactPreference, scoped);
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const productWatchesDeleted = await em.nativeDelete(MarketingProductWatch, scoped);
    /**
     * The referral graph is unlinked from BOTH ends, and the erased person's code is retired with it.
     *
     * Retiring the code is the point: a code is a thing other people type, and one whose owner has been
     * forgotten must stop resolving rather than quietly keep accruing claims for nobody. The redemption rows
     * stay so that the OTHER party's counts — the referrals they made, the rewards they were paid on — do not
     * silently drop by one.
     */
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const referralCodes = await em.nativeUpdate(MarketingReferralCode, { tenantId: scope.tenantId, organizationId: scope.organizationId, referrerEntityId: subjectEntityId }, { referrerEntityId: null, deletedAt: now });
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const referralsMade = await em.nativeUpdate(MarketingReferralRedemption, { tenantId: scope.tenantId, organizationId: scope.organizationId, referrerEntityId: subjectEntityId }, { referrerEntityId: null });
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const referralsReceived = await em.nativeUpdate(MarketingReferralRedemption, { tenantId: scope.tenantId, organizationId: scope.organizationId, referredEntityId: subjectEntityId }, { referredEntityId: null });
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const emailIndex = await em.nativeUpdate(MarketingEmailIndex, scoped, { subjectEntityId: null });
    const listMembers = await findWithDecryption(em, MarketingStaticListMember, { tenantId: scope.tenantId, organizationId: scope.organizationId, contactId: subjectEntityId }, undefined, scope);
    for (const member of listMembers) {
        member.contactId = null;
        member.email = '';
        member.normalizedEmailHash = `erased:${member.id}`;
    }
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const runWaits = await em.nativeUpdate(MarketingRunWait, scoped, { subjectEntityId: null });
    await em.flush();
    const consentKept = await em.count(MarketingConsent, scoped);
    /**
     * The one thing written rather than removed: that this happened.
     *
     * Everything above unlinks, so afterwards nothing would say the person asked to be forgotten — and score rules,
     * which derive points from the customer record, would start a new ledger for them on the next pass. Idempotent,
     * because a second erasure of the same person is a legitimate request and must not fail on the first one's row.
     */
    // `em.execute` for the reason given above: on the pool this row would commit on its own, and a failure
    // after it would leave somebody recorded as erased with every other change rolled back.
    await em.execute(`insert into marketing_subject_erasures (tenant_id, organization_id, subject_entity_id, erased_at)
     values (?, ?, ?, ?)
     on conflict (tenant_id, organization_id, subject_entity_id) do nothing`, [scope.tenantId, scope.organizationId, subjectEntityId, now]);
    return {
        subjectEntityId,
        erasedAt: now.toISOString(),
        runs,
        messages,
        scoreEntries,
        surveyAnswers,
        referralRows: referralCodes + referralsMade + referralsReceived,
        preferencesDeleted,
        productWatchesDeleted,
        consentKept,
        linkUrls: Number(linkUrls ?? 0),
        deadLettersDeleted: Number(deadLettersDeleted ?? 0),
        inboundRequestsDeleted: Number(inboundRequestsDeleted ?? 0),
        emailIndex,
        runWaits,
    };
}
/**
 * Whether this person's marketing data was erased.
 *
 * Asked by everything that would otherwise write about them again — enrolling them in a campaign, a bulk action
 * over a segment — because erasure only unlinks what existed; it cannot stop what comes next unless somebody asks.
 */
export async function isErasedSubject(em, subjectEntityId, scope) {
    const rows = await em.getConnection().execute(`select 1 as erased from marketing_subject_erasures
      where subject_entity_id = ? and tenant_id = ? and organization_id = ?
      limit 1`, [subjectEntityId, scope.tenantId, scope.organizationId]);
    return rows.length > 0;
}
/** The tables this module holds subject data in. Exported so the tests can hold both halves to it. */
export const SUBJECT_DATA_TABLES = [
    'marketing_campaign_runs',
    'marketing_message_sends',
    'marketing_message_send_events',
    'marketing_customer_score_entries',
    'marketing_consents',
    'marketing_consent_events',
    'marketing_survey_prompts',
    'marketing_contact_preferences',
    'marketing_product_watches',
    'marketing_referral_codes',
    'marketing_referral_redemptions',
    'marketing_subject_erasures',
    'marketing_inbound_requests',
    'marketing_email_index',
    'marketing_run_waits',
    'marketing_static_list_members',
];
