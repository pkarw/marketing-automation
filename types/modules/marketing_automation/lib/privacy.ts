import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { getLookupValuesByKind, normalizePrivacyIdentifierValue, type PrivacyCountResult, type PrivacyEraseOptions, type PrivacyEraseResult, type PrivacyEraseTableBreakdown, type PrivacyExportResult, type PrivacyHandler, type PrivacyLookup, type PrivacyPostEraseContext, type PrivacyRecordRef, type PrivacyRequest, type PrivacyRetainedEntry, type PrivacyScope, type PrivacySubject, } from "@open-mercato/shared/modules/privacy";
import { MarketingCampaignRun, MarketingConsent, MarketingConsentEvent, MarketingContactPreference, MarketingCustomerScoreEntry, MarketingDispatchDeadLetter, MarketingDoiToken, MarketingEmailIndex, MarketingEmailSuppression, MarketingFormSubmission, MarketingHoldoutAssignment, MarketingInboundRequest, MarketingIssuedCoupon, MarketingMessageSend, MarketingMessageSendEvent, MarketingPortalMessage, MarketingProductWatch, MarketingReferralCode, MarketingReferralRedemption, MarketingRfmSnapshot, MarketingRunWait, MarketingSalesReplyPause, MarketingStaticList, MarketingStaticListMember, MarketingSubjectErasure, MarketingSurveyPrompt, MarketingInvoiceGuardState, MarketingSunsetState, MarketingAdSyncMembership, MarketingGdprAuditExport, MarketingMigrationItem, MarketingShadowRunEntry, MarketingPushSubscription, } from "../data/entities.js";
import { marketingEmailHash, marketingEmailHashCandidates, normalizeMarketingEmail } from "./email-lookup.js";
import { findSubjectByEmailWithIndex } from "./email-index.js";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIVE_RUN_STATUSES = ['running', 'waiting', 'claimed', 'paused'] as const;
function toIso(value: Date | string | null | undefined): string | null {
    if (!value)
        return null;
    return value instanceof Date ? value.toISOString() : String(value);
}
function scopeWhere(scope: PrivacyScope): Record<string, unknown> {
    if (!scope.organizationId)
        return { tenantId: scope.tenantId };
    return { tenantId: scope.tenantId, organizationId: scope.organizationId };
}
function decryptScope(scope: PrivacyScope) {
    return { tenantId: scope.tenantId, organizationId: scope.organizationId };
}
function lookupEmails(lookup: PrivacyLookup | undefined): string[] {
    return getLookupValuesByKind(lookup, 'email').map((value) => normalizePrivacyIdentifierValue(value, 'email')).filter(Boolean);
}
function lookupPhones(lookup: PrivacyLookup | undefined): string[] {
    return getLookupValuesByKind(lookup, 'phone').map((value) => normalizePrivacyIdentifierValue(value, 'phone_e164')).filter(Boolean);
}
function payloadPhone(payload: Record<string, unknown> | null | undefined): string | null {
    if (!payload)
        return null;
    for (const key of ['phone', 'phone_e164', 'telephone', 'mobile']) {
        const value = payload[key];
        if (typeof value === 'string' && value.trim())
            return normalizePrivacyIdentifierValue(value, 'phone_e164');
    }
    return null;
}
type ResolvedMarketingRecords = {
    consents: MarketingConsent[];
    consentEvents: MarketingConsentEvent[];
    preferences: MarketingContactPreference[];
    scoreEntries: MarketingCustomerScoreEntry[];
    messageSends: MarketingMessageSend[];
    messageSendEvents: MarketingMessageSendEvent[];
    productWatches: MarketingProductWatch[];
    referralCodes: MarketingReferralCode[];
    referralRedemptions: MarketingReferralRedemption[];
    surveyPrompts: MarketingSurveyPrompt[];
    subjectErasures: MarketingSubjectErasure[];
    inboundRequests: MarketingInboundRequest[];
    emailIndex: MarketingEmailIndex[];
    runWaits: MarketingRunWait[];
    listMembers: MarketingStaticListMember[];
    campaignRuns: MarketingCampaignRun[];
    formSubmissions: MarketingFormSubmission[];
    doiTokens: MarketingDoiToken[];
    suppressions: MarketingEmailSuppression[];
    rfmSnapshots: MarketingRfmSnapshot[];
    salesReplyPauses: MarketingSalesReplyPause[];
    issuedCoupons: MarketingIssuedCoupon[];
    portalMessages: MarketingPortalMessage[];
    holdoutAssignments: MarketingHoldoutAssignment[];
    deadLetters: MarketingDispatchDeadLetter[];
    migrationItems: MarketingMigrationItem[];
    shadowRuns: MarketingShadowRunEntry[];
    pushSubscriptions: MarketingPushSubscription[];
    personIds: string[];
    emails: string[];
};
function emptyRecords(): ResolvedMarketingRecords {
    return {
        consents: [],
        consentEvents: [],
        preferences: [],
        scoreEntries: [],
        messageSends: [],
        messageSendEvents: [],
        productWatches: [],
        referralCodes: [],
        referralRedemptions: [],
        surveyPrompts: [],
        subjectErasures: [],
        inboundRequests: [],
        emailIndex: [],
        runWaits: [],
        listMembers: [],
        campaignRuns: [],
        formSubmissions: [],
        doiTokens: [],
        suppressions: [],
        rfmSnapshots: [],
        salesReplyPauses: [],
        issuedCoupons: [],
        portalMessages: [],
        holdoutAssignments: [],
        deadLetters: [],
        migrationItems: [],
        shadowRuns: [],
        pushSubscriptions: [],
        personIds: [],
        emails: [],
    };
}
export function createMarketingAutomationPrivacyHandler(em: EntityManager): PrivacyHandler {
    const resolvePersonIds = async (targetEm: EntityManager, request: PrivacyRequest): Promise<{
        personIds: string[];
        emails: string[];
        phones: string[];
    }> => {
        const personIds = new Set<string>(getLookupValuesByKind(request.lookup, 'person_id').filter((id) => UUID_RE.test(id)));
        if (request.subject?.kind === 'customers:person' && UUID_RE.test(request.subject.id)) {
            personIds.add(request.subject.id);
        }
        const emails = lookupEmails(request.lookup);
        const phones = lookupPhones(request.lookup);
        const scope = request.scope;
        if (scope.tenantId && scope.organizationId) {
            for (const email of emails) {
                const found = await findSubjectByEmailWithIndex(targetEm, {
                    tenantId: scope.tenantId,
                    organizationId: scope.organizationId,
                }, email).catch(() => null);
                if (found && UUID_RE.test(found))
                    personIds.add(found);
                const hashes = marketingEmailHashCandidates(email);
                const members = await findWithDecryption(targetEm, MarketingStaticListMember, { ...scopeWhere(scope), normalizedEmailHash: { $in: hashes } }, undefined, decryptScope(scope));
                for (const member of members) {
                    if (member.contactId && UUID_RE.test(member.contactId))
                        personIds.add(member.contactId);
                }
                const submissions = await findWithDecryption(targetEm, MarketingFormSubmission, { ...scopeWhere(scope), normalizedEmailHash: { $in: hashes } }, undefined, decryptScope(scope));
                for (const submission of submissions) {
                    if (submission.contactId && UUID_RE.test(submission.contactId))
                        personIds.add(submission.contactId);
                }
            }
        }
        return { personIds: Array.from(personIds), emails, phones };
    };
    const resolveRecords = async (targetEm: EntityManager, request: PrivacyRequest): Promise<ResolvedMarketingRecords> => {
        const empty = emptyRecords();
        if (!request.scope.tenantId)
            return empty;
        const { personIds, emails, phones } = await resolvePersonIds(targetEm, request);
        const ids = personIds;
        const base = scopeWhere(request.scope);
        const scope = decryptScope(request.scope);
        const hashCandidates = emails.flatMap((email) => marketingEmailHashCandidates(email));
        const [consents, consentEvents, preferences, scoreEntries, messageSends, productWatches, referralCodes, referralRedemptions, surveyPrompts, subjectErasures, inboundRequests, emailIndex, runWaits, campaignRuns, rfmSnapshots, salesReplyPauses, issuedCoupons, portalMessages, holdoutAssignments,] = ids.length === 0
            ? [[], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], [], []]
            : await Promise.all([
                findWithDecryption(targetEm, MarketingConsent, { ...base, subjectEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingConsentEvent, { ...base, subjectEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingContactPreference, { ...base, subjectEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingCustomerScoreEntry, { ...base, subjectEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingMessageSend, { ...base, subjectEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingProductWatch, { ...base, subjectEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingReferralCode, { ...base, referrerEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingReferralRedemption, {
                    ...base,
                    $or: [{ referrerEntityId: { $in: ids } }, { referredEntityId: { $in: ids } }],
                }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingSurveyPrompt, { ...base, subjectEntityId: { $in: ids } }, undefined, scope),
                findWithDecryption(targetEm, MarketingSubjectErasure, { ...base, subjectEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingInboundRequest, { ...base, subjectEntityId: { $in: ids } }, undefined, scope),
                findWithDecryption(targetEm, MarketingEmailIndex, { ...base, subjectEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingRunWait, { ...base, subjectEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingCampaignRun, { ...base, subjectEntityId: { $in: ids } }, undefined, scope),
                findWithDecryption(targetEm, MarketingRfmSnapshot, { ...base, subjectEntityId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingSalesReplyPause, { ...base, subjectEntityId: { $in: ids } }, undefined, scope),
                findWithDecryption(targetEm, MarketingIssuedCoupon, { ...base, contactId: { $in: ids } }, undefined, decryptScope(request.scope)),
                findWithDecryption(targetEm, MarketingPortalMessage, { ...base, customerId: { $in: ids } }, undefined, scope),
                findWithDecryption(targetEm, MarketingHoldoutAssignment, { ...base, subjectId: { $in: ids } }, undefined, decryptScope(request.scope)),
            ]);
        const listMembers = hashCandidates.length > 0 || ids.length > 0
            ? await findWithDecryption(targetEm, MarketingStaticListMember, {
                ...base,
                $or: [
                    ...(hashCandidates.length > 0 ? [{ normalizedEmailHash: { $in: hashCandidates } }] : []),
                    ...(ids.length > 0 ? [{ contactId: { $in: ids } }] : []),
                ],
            }, undefined, scope)
            : [];
        let formSubmissions = hashCandidates.length > 0 || ids.length > 0
            ? await findWithDecryption(targetEm, MarketingFormSubmission, {
                ...base,
                $or: [
                    ...(hashCandidates.length > 0 ? [{ normalizedEmailHash: { $in: hashCandidates } }] : []),
                    ...(ids.length > 0 ? [{ contactId: { $in: ids } }] : []),
                ],
            }, undefined, scope)
            : [];
        if (phones.length > 0) {
            const scopedSubmissions = await findWithDecryption(targetEm, MarketingFormSubmission, base, undefined, scope);
            const phoneSet = new Set(phones);
            const phoneMatches = scopedSubmissions.filter((row) => {
                const phone = payloadPhone(row.payload);
                return phone !== null && phoneSet.has(phone);
            });
            const seen = new Set(formSubmissions.map((row) => row.id));
            for (const row of phoneMatches) {
                if (!seen.has(row.id))
                    formSubmissions = [...formSubmissions, row];
            }
        }
        const submissionIds = formSubmissions.map((row) => row.id);
        const doiTokens = submissionIds.length > 0 || emails.length > 0
            ? await findWithDecryption(targetEm, MarketingDoiToken, {
                ...base,
                ...(submissionIds.length > 0 ? { submissionId: { $in: submissionIds } } : {}),
            }, undefined, scope).then((rows) => {
                if (emails.length === 0)
                    return rows;
                const emailSet = new Set(emails.map(normalizeMarketingEmail));
                return rows.filter((row) => emailSet.has(normalizeMarketingEmail(row.email)) || submissionIds.includes(row.submissionId));
            })
            : [];
        const suppressions = hashCandidates.length > 0
            ? await findWithDecryption(targetEm, MarketingEmailSuppression, { ...base, emailHash: { $in: hashCandidates } }, undefined, decryptScope(request.scope))
            : [];
        const sendIds = messageSends.map((s) => s.id);
        const messageSendEvents = sendIds.length > 0
            ? await findWithDecryption(targetEm, MarketingMessageSendEvent, { ...base, sendId: { $in: sendIds } }, undefined, decryptScope(request.scope))
            : [];
        const migrationItems = hashCandidates.length > 0 || ids.length > 0
            ? await findWithDecryption(targetEm, MarketingMigrationItem, {
                ...base,
                $or: [
                    ...(hashCandidates.length > 0 ? [{ emailHash: { $in: hashCandidates } }] : []),
                    ...(ids.length > 0 ? [{ personId: { $in: ids } }] : []),
                ],
            }, undefined, scope)
            : [];
        const shadowRuns = hashCandidates.length > 0 || ids.length > 0
            ? await findWithDecryption(targetEm, MarketingShadowRunEntry, {
                ...base,
                $or: [
                    ...(hashCandidates.length > 0 ? [{ emailHash: { $in: hashCandidates } }] : []),
                    ...(ids.length > 0 ? [{ personId: { $in: ids } }] : []),
                ],
            }, undefined, scope)
            : [];
        const deadLetters = ids.length > 0
            ? await findWithDecryption(targetEm, MarketingDispatchDeadLetter, {
                $and: [
                    { $or: [{ tenantId: request.scope.tenantId }, { tenantId: null }] },
                    ...(request.scope.organizationId
                        ? [{ $or: [{ organizationId: request.scope.organizationId }, { organizationId: null }] }]
                        : []),
                ],
            }, undefined, scope).then((rows) => rows.filter((row) => ids.some((id) => JSON.stringify(row.payload ?? {}).includes(id))))
            : [];
        return {
            consents,
            consentEvents,
            preferences,
            scoreEntries,
            messageSends,
            messageSendEvents,
            productWatches,
            referralCodes,
            referralRedemptions,
            surveyPrompts,
            subjectErasures,
            inboundRequests,
            emailIndex,
            runWaits,
            listMembers,
            campaignRuns,
            formSubmissions,
            doiTokens,
            suppressions,
            rfmSnapshots,
            salesReplyPauses,
            issuedCoupons,
            portalMessages,
            holdoutAssignments,
            deadLetters,
            migrationItems,
            shadowRuns,
            pushSubscriptions: ids.length === 0
                ? []
                : await findWithDecryption(targetEm, MarketingPushSubscription, { ...base, customerId: { $in: ids } }, undefined, decryptScope(request.scope)),
            personIds: ids,
            emails,
        };
    };
    const countSections = (records: ResolvedMarketingRecords): PrivacyCountResult => {
        const pairs: Array<[
            string,
            number
        ]> = [
            ['marketing_consents', records.consents.length],
            ['marketing_consent_events', records.consentEvents.length],
            ['marketing_contact_preferences', records.preferences.length],
            ['marketing_customer_score_entries', records.scoreEntries.length],
            ['marketing_message_sends', records.messageSends.length],
            ['marketing_message_send_events', records.messageSendEvents.length],
            ['marketing_product_watches', records.productWatches.length],
            ['marketing_referral_codes', records.referralCodes.length],
            ['marketing_referral_redemptions', records.referralRedemptions.length],
            ['marketing_survey_prompts', records.surveyPrompts.length],
            ['marketing_subject_erasures', records.subjectErasures.length],
            ['marketing_inbound_requests', records.inboundRequests.length],
            ['marketing_email_index', records.emailIndex.length],
            ['marketing_run_waits', records.runWaits.length],
            ['marketing_static_list_members', records.listMembers.length],
            ['marketing_campaign_runs', records.campaignRuns.length],
            ['marketing_form_submissions', records.formSubmissions.length],
            ['marketing_doi_tokens', records.doiTokens.length],
            ['marketing_email_suppressions', records.suppressions.length],
            ['marketing_rfm_snapshots', records.rfmSnapshots.length],
            ['marketing_sales_reply_pauses', records.salesReplyPauses.length],
            ['marketing_issued_coupons', records.issuedCoupons.length],
            ['marketing_portal_messages', records.portalMessages.length],
            ['marketing_holdout_assignments', records.holdoutAssignments.length],
            ['marketing_dispatch_dead_letters', records.deadLetters.length],
            ['marketing_migration_items', records.migrationItems.length],
            ['marketing_shadow_run_entries', records.shadowRuns.length],
            ['marketing_push_subscriptions', records.pushSubscriptions.length],
        ];
        return {
            sections: pairs.filter(([, count]) => count > 0).map(([key, recordsCount]) => ({ key, records: recordsCount })),
            files: 0,
        };
    };
    return {
        async findSubjects(scope: PrivacyScope, lookup: PrivacyLookup): Promise<PrivacySubject[]> {
            if (!scope.tenantId)
                return [];
            const request: PrivacyRequest = { scope, lookup };
            const records = await resolveRecords(em, request);
            const found = new Map<string, PrivacySubject>();
            for (const id of records.personIds)
                found.set(id, { kind: 'customers:person', id });
            const add = (id: string | null | undefined) => {
                if (id && UUID_RE.test(id))
                    found.set(id, { kind: 'customers:person', id });
            };
            for (const row of records.consents)
                add(row.subjectEntityId);
            for (const row of records.listMembers)
                add(row.contactId);
            for (const row of records.formSubmissions)
                add(row.contactId);
            return Array.from(found.values());
        },
        async countSubject(request: PrivacyRequest): Promise<PrivacyCountResult> {
            return countSections(await resolveRecords(em, request));
        },
        async exportSubject(request: PrivacyRequest): Promise<PrivacyExportResult> {
            const records = await resolveRecords(em, request);
            const sections: PrivacyExportResult['sections'] = [];
            const push = (key: string, rows: Array<Record<string, unknown>>) => {
                if (rows.length > 0)
                    sections.push({ key, records: rows });
            };
            push('marketing_consents', records.consents.map((c) => ({
                id: c.id, channel: c.channel, state: c.state, reason: c.reason ?? null, source: c.source,
                createdAt: toIso(c.createdAt), updatedAt: toIso(c.updatedAt),
            })));
            push('marketing_consent_events', records.consentEvents.map((e) => ({
                id: e.id, channel: e.channel, state: e.state, reason: e.reason ?? null, source: e.source,
                campaignId: e.campaignId ?? null, occurredAt: toIso(e.occurredAt),
            })));
            push('marketing_contact_preferences', records.preferences.map((p) => ({
                id: p.id, maxPerWeek: p.maxPerWeek ?? null, pausedUntil: toIso(p.pausedUntil), locale: p.locale ?? null,
                source: p.source, updatedAt: toIso(p.updatedAt),
            })));
            push('marketing_customer_score_entries', records.scoreEntries.map((s) => ({
                id: s.id, points: s.points, reason: s.reason ?? null, source: s.source, campaignId: s.campaignId ?? null,
                occurredAt: toIso(s.occurredAt),
            })));
            push('marketing_product_watches', records.productWatches.map((w) => ({
                id: w.id, sku: w.sku, currencyCode: w.currencyCode, watchedPriceGross: w.watchedPriceGross ?? null,
                notifiedCount: w.notifiedCount, createdAt: toIso(w.createdAt),
            })));
            push('marketing_referral_codes', records.referralCodes.map((c) => ({
                id: c.id, code: c.code, createdAt: toIso(c.createdAt),
            })));
            push('marketing_referral_redemptions', records.referralRedemptions.map((r) => ({
                id: r.id, codeId: r.codeId, status: r.status, orderId: r.orderId ?? null,
                convertedAt: toIso(r.convertedAt), createdAt: toIso(r.createdAt),
            })));
            push('marketing_message_sends', records.messageSends.map((s) => ({
                id: s.id, campaignId: s.campaignId ?? null, channel: s.channel, status: s.status, sentAt: toIso(s.sentAt),
            })));
            push('marketing_message_send_events', records.messageSendEvents.map((e) => ({
                id: e.id, sendId: e.sendId ?? null, type: e.type, occurredAt: toIso(e.occurredAt),
            })));
            push('marketing_survey_prompts', records.surveyPrompts.map((p) => ({
                id: p.id, campaignId: p.campaignId, question: p.question, score: p.score ?? null, comment: p.comment ?? null,
                askedAt: toIso(p.askedAt), answeredAt: toIso(p.answeredAt),
            })));
            push('marketing_inbound_requests', records.inboundRequests.map((r) => ({
                id: r.id, hookId: r.hookId, outcome: r.outcome, bodyBytes: r.bodyBytes, receivedAt: toIso(r.receivedAt),
            })));
            push('marketing_static_list_members', records.listMembers.map((m) => ({
                id: m.id, listId: m.listId, email: m.email, consentStatus: m.consentStatus, addedAt: toIso(m.addedAt),
            })));
            push('marketing_campaign_runs', records.campaignRuns.map((r) => ({
                id: r.id, campaignId: r.campaignId, status: r.status, triggerEventId: r.triggerEventId,
                startedAt: toIso(r.startedAt), completedAt: toIso(r.completedAt),
            })));
            push('marketing_form_submissions', records.formSubmissions.map((s) => ({
                id: s.id, formId: s.formId, email: s.email, status: s.status, payload: s.payload, submittedAt: toIso(s.submittedAt),
            })));
            push('marketing_rfm_snapshots', records.rfmSnapshots.map((s) => ({
                id: s.id, previousGroup: s.previousGroup ?? null, currentGroup: s.currentGroup, changedAt: toIso(s.changedAt),
            })));
            push('marketing_sales_reply_pauses', records.salesReplyPauses.map((p) => ({
                id: p.id, campaignId: p.campaignId, reaction: p.reaction, pausedAt: toIso(p.pausedAt), explain: p.explain ?? null,
            })));
            push('marketing_issued_coupons', records.issuedCoupons.map((c) => ({
                id: c.id, campaignId: c.campaignId, code: c.code, redeemedAt: toIso(c.redeemedAt), orderId: c.orderId ?? null,
            })));
            push('marketing_portal_messages', records.portalMessages.map((m) => ({
                id: m.id, title: m.title, body: m.body, createdAt: toIso(m.createdAt),
            })));
            push('marketing_push_subscriptions', records.pushSubscriptions.map((row) => ({
                id: row.id, customerId: row.customerId, channelStatus: row.channelStatus, optedInAt: toIso(row.optedInAt), userAgentFamily: row.userAgentFamily ?? null,
            })));
            push('marketing_holdout_assignments', records.holdoutAssignments.map((a) => ({
                id: a.id, holdoutGroupId: a.holdoutGroupId, bucket: a.bucket, assignedAt: toIso(a.assignedAt),
            })));
            push('marketing_email_suppressions', records.suppressions.map((s) => ({
                id: s.id, reason: s.reason, source: s.source, createdAt: toIso(s.createdAt),
            })));
            push('marketing_subject_erasures', records.subjectErasures.map((e) => ({
                id: e.id, erasedAt: toIso(e.erasedAt),
            })));
            push('marketing_migration_items', records.migrationItems.map((item) => ({
                id: item.id, phase: item.phase, status: item.status, createdAt: toIso(item.createdAt),
            })));
            push('marketing_shadow_run_entries', records.shadowRuns.map((entry) => ({
                id: entry.id, decision: entry.decision, reasonCode: entry.reasonCode ?? null, createdAt: toIso(entry.createdAt),
            })));
            return { sections };
        },
        async lockSubject(request, execution) {
            const lock = async (ownerEm: EntityManager) => {
                const records = await resolveRecords(ownerEm, request);
                const now = new Date();
                if (records.campaignRuns.length > 0) {
                    for (const run of records.campaignRuns) {
                        if ((ACTIVE_RUN_STATUSES as readonly string[]).includes(run.status)) {
                            run.status = 'exited';
                            run.completedAt = now;
                            run.resumeAt = null;
                        }
                    }
                    await ownerEm.flush();
                }
                if (records.runWaits.length > 0) {
                    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
                    await ownerEm.nativeUpdate(MarketingRunWait, { id: { $in: records.runWaits.map((row) => row.id) }, status: 'waiting' }, { status: 'timed_out' });
                }
                if (records.messageSends.length > 0) {
                    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
                    await ownerEm.nativeUpdate(MarketingMessageSend, { id: { $in: records.messageSends.map((row) => row.id) }, status: 'reserved' }, { status: 'suppressed', suppressionReason: 'privacy_lock' });
                }
                if (request.scope.organizationId) {
                    for (const email of records.emails) {
                        const hash = marketingEmailHash(email);
                        const existing = await findOneWithDecryption(ownerEm, MarketingEmailSuppression, {
                            tenantId: request.scope.tenantId,
                            organizationId: request.scope.organizationId,
                            emailHash: { $in: marketingEmailHashCandidates(email) },
                        }, undefined, { tenantId: request.scope.tenantId, organizationId: request.scope.organizationId });
                        if (!existing) {
                            ownerEm.persist(ownerEm.create(MarketingEmailSuppression, {
                                tenantId: request.scope.tenantId,
                                organizationId: request.scope.organizationId,
                                emailHash: hash,
                                reason: 'manual',
                                source: 'privacy_lock',
                            }));
                        }
                    }
                    await ownerEm.flush();
                }
                return { locked: true };
            };
            return execution.withReceipt ? execution.withReceipt('lock', (tx) => lock(tx)) : lock(em);
        },
        async eraseSubject(request: PrivacyRequest, opts: PrivacyEraseOptions): Promise<PrivacyEraseResult> {
            const runErase = async (ownerEm: EntityManager): Promise<PrivacyEraseResult> => {
                const records = await resolveRecords(ownerEm, request);
                const retained: PrivacyRetainedEntry[] = [];
                const retain = (table: string, count: number) => {
                    if (count > 0) {
                        retained.push({
                            table,
                            count,
                            reason: 'legal_retention',
                            retainedUntil: null,
                            disposition: 'independent_evidence',
                            ...(request.subject ? { subject: request.subject } : {}),
                        });
                    }
                };
                retain('marketing_consents', records.consents.length);
                retain('marketing_consent_events', records.consentEvents.length);
                retain('marketing_subject_erasures', records.subjectErasures.length);
                retain('marketing_email_suppressions', Math.max(records.suppressions.length, records.emails.length > 0 ? 1 : 0));
                const touched: PrivacyRecordRef[] = [];
                const deletedRefs: PrivacyRecordRef[] = [];
                const anonymizedRefs: PrivacyRecordRef[] = [];
                const pushDeleted = (entityType: string, recordId: string, organizationId: string) => {
                    const ref: PrivacyRecordRef = { entityType, recordId, organizationId };
                    touched.push(ref);
                    deletedRefs.push(ref);
                };
                const pushAnonymized = (entityType: string, recordId: string, organizationId: string) => {
                    const ref: PrivacyRecordRef = { entityType, recordId, organizationId };
                    touched.push(ref);
                    anonymizedRefs.push(ref);
                };
                for (const p of records.preferences)
                    pushDeleted('marketing_automation:marketing_contact_preference', p.id, p.organizationId);
                for (const s of records.scoreEntries)
                    pushDeleted('marketing_automation:marketing_customer_score_entry', s.id, s.organizationId);
                for (const w of records.productWatches)
                    pushDeleted('marketing_automation:marketing_product_watch', w.id, w.organizationId);
                for (const c of records.referralCodes)
                    pushDeleted('marketing_automation:marketing_referral_code', c.id, c.organizationId);
                for (const r of records.referralRedemptions) {
                    if (r.orderId)
                        pushAnonymized('marketing_automation:marketing_referral_redemption', r.id, r.organizationId);
                    else
                        pushDeleted('marketing_automation:marketing_referral_redemption', r.id, r.organizationId);
                }
                for (const sp of records.surveyPrompts)
                    pushDeleted('marketing_automation:marketing_survey_prompt', sp.id, sp.organizationId);
                for (const ir of records.inboundRequests)
                    pushDeleted('marketing_automation:marketing_inbound_request', ir.id, ir.organizationId);
                for (const row of records.emailIndex)
                    pushDeleted('marketing_automation:marketing_email_index', row.id, row.organizationId);
                for (const row of records.runWaits)
                    pushDeleted('marketing_automation:marketing_run_wait', row.id, row.organizationId);
                for (const row of records.listMembers)
                    pushDeleted('marketing_automation:marketing_static_list_member', row.id, row.organizationId);
                for (const row of records.formSubmissions)
                    pushDeleted('marketing_automation:marketing_form_submission', row.id, row.organizationId);
                for (const row of records.doiTokens)
                    pushDeleted('marketing_automation:marketing_doi_token', row.id, row.organizationId);
                for (const row of records.rfmSnapshots)
                    pushDeleted('marketing_automation:marketing_rfm_snapshot', row.id, row.organizationId);
                for (const row of records.salesReplyPauses)
                    pushDeleted('marketing_automation:marketing_sales_reply_pause', row.id, row.organizationId);
                for (const row of records.portalMessages)
                    pushDeleted('marketing_automation:marketing_portal_message', row.id, row.organizationId);
                for (const row of records.pushSubscriptions)
                    pushDeleted('marketing_automation:marketing_push_subscription', row.id, row.organizationId);
                for (const row of records.holdoutAssignments)
                    pushDeleted('marketing_automation:marketing_holdout_assignment', row.id, row.organizationId);
                for (const row of records.deadLetters)
                    pushDeleted('marketing_automation:marketing_dispatch_dead_letter', row.id, row.organizationId ?? request.scope.organizationId ?? '');
                for (const row of records.issuedCoupons) {
                    if (row.orderId || row.redeemedAt)
                        pushAnonymized('marketing_automation:marketing_issued_coupon', row.id, row.organizationId);
                    else
                        pushDeleted('marketing_automation:marketing_issued_coupon', row.id, row.organizationId);
                }
                for (const send of records.messageSends)
                    pushAnonymized('marketing_automation:marketing_message_send', send.id, send.organizationId);
                for (const evt of records.messageSendEvents)
                    pushAnonymized('marketing_automation:marketing_message_send_event', evt.id, evt.organizationId);
                for (const run of records.campaignRuns)
                    pushAnonymized('marketing_automation:marketing_campaign_run', run.id, run.organizationId);
                const tableBreakdown: PrivacyEraseTableBreakdown[] = [
                    ...deletedRefs.length ? [] : [],
                    ...(records.preferences.length > 0 ? [{ table: 'marketing_contact_preferences', action: 'delete' as const, count: records.preferences.length }] : []),
                    ...(records.scoreEntries.length > 0 ? [{ table: 'marketing_customer_score_entries', action: 'delete' as const, count: records.scoreEntries.length }] : []),
                    ...(records.productWatches.length > 0 ? [{ table: 'marketing_product_watches', action: 'delete' as const, count: records.productWatches.length }] : []),
                    ...(records.referralCodes.length > 0 ? [{ table: 'marketing_referral_codes', action: 'delete' as const, count: records.referralCodes.length }] : []),
                    ...(records.referralRedemptions.length > 0 ? [{ table: 'marketing_referral_redemptions', action: 'delete' as const, count: records.referralRedemptions.length }] : []),
                    ...(records.surveyPrompts.length > 0 ? [{ table: 'marketing_survey_prompts', action: 'delete' as const, count: records.surveyPrompts.length }] : []),
                    ...(records.inboundRequests.length > 0 ? [{ table: 'marketing_inbound_requests', action: 'delete' as const, count: records.inboundRequests.length }] : []),
                    ...(records.emailIndex.length > 0 ? [{ table: 'marketing_email_index', action: 'delete' as const, count: records.emailIndex.length }] : []),
                    ...(records.runWaits.length > 0 ? [{ table: 'marketing_run_waits', action: 'delete' as const, count: records.runWaits.length }] : []),
                    ...(records.listMembers.length > 0 ? [{ table: 'marketing_static_list_members', action: 'delete' as const, count: records.listMembers.length }] : []),
                    ...(records.formSubmissions.length > 0 ? [{ table: 'marketing_form_submissions', action: 'delete' as const, count: records.formSubmissions.length }] : []),
                    ...(records.doiTokens.length > 0 ? [{ table: 'marketing_doi_tokens', action: 'delete' as const, count: records.doiTokens.length }] : []),
                    ...(records.rfmSnapshots.length > 0 ? [{ table: 'marketing_rfm_snapshots', action: 'delete' as const, count: records.rfmSnapshots.length }] : []),
                    ...(records.salesReplyPauses.length > 0 ? [{ table: 'marketing_sales_reply_pauses', action: 'delete' as const, count: records.salesReplyPauses.length }] : []),
                    ...(records.portalMessages.length > 0 ? [{ table: 'marketing_portal_messages', action: 'delete' as const, count: records.portalMessages.length }] : []),
                    ...(records.pushSubscriptions.length > 0 ? [{ table: 'marketing_push_subscriptions', action: 'delete' as const, count: records.pushSubscriptions.length }] : []),
                    ...(records.holdoutAssignments.length > 0 ? [{ table: 'marketing_holdout_assignments', action: 'delete' as const, count: records.holdoutAssignments.length }] : []),
                    ...(records.deadLetters.length > 0 ? [{ table: 'marketing_dispatch_dead_letters', action: 'delete' as const, count: records.deadLetters.length }] : []),
                    ...(records.issuedCoupons.length > 0 ? [{ table: 'marketing_issued_coupons', action: 'delete' as const, count: records.issuedCoupons.length }] : []),
                    ...(records.messageSends.length > 0 ? [{ table: 'marketing_message_sends', action: 'anonymize' as const, count: records.messageSends.length }] : []),
                    ...(records.messageSendEvents.length > 0 ? [{ table: 'marketing_message_send_events', action: 'anonymize' as const, count: records.messageSendEvents.length }] : []),
                    ...(records.campaignRuns.length > 0 ? [{ table: 'marketing_campaign_runs', action: 'anonymize' as const, count: records.campaignRuns.length }] : []),
                    ...retained.map((entry) => ({
                        table: entry.table,
                        action: 'retain' as const,
                        count: entry.count,
                        reason: entry.reason,
                    })),
                ];
                if (opts.dryRun) {
                    return {
                        deleted: deletedRefs.length,
                        anonymized: anonymizedRefs.length,
                        retained,
                        touched,
                        filesToDelete: [],
                        deletedRefs,
                        anonymizedRefs,
                        blockers: [],
                        tableBreakdown,
                    };
                }
                const deleteIds = async <T extends {
                    id: string;
                }>(_entity: unknown, rows: T[]) => {
                    if (rows.length === 0)
                        return;
                    for (const row of rows)
                        ownerEm.remove(row as never);
                    await ownerEm.flush();
                };
                await deleteIds(MarketingContactPreference, records.preferences);
                await deleteIds(MarketingCustomerScoreEntry, records.scoreEntries);
                await deleteIds(MarketingProductWatch, records.productWatches);
                await deleteIds(MarketingReferralCode, records.referralCodes);
                for (const redemption of records.referralRedemptions) {
                    if (redemption.orderId) {
                        if (records.personIds.includes(redemption.referrerEntityId ?? ''))
                            redemption.referrerEntityId = null;
                        if (records.personIds.includes(redemption.referredEntityId ?? ''))
                            redemption.referredEntityId = null;
                    }
                }
                const deletableRedemptions = records.referralRedemptions.filter((row) => !row.orderId);
                await deleteIds(MarketingReferralRedemption, deletableRedemptions);
                await deleteIds(MarketingSurveyPrompt, records.surveyPrompts);
                await deleteIds(MarketingInboundRequest, records.inboundRequests);
                await deleteIds(MarketingEmailIndex, records.emailIndex);
                await deleteIds(MarketingRunWait, records.runWaits);
                await deleteIds(MarketingStaticListMember, records.listMembers);
                await deleteIds(MarketingFormSubmission, records.formSubmissions);
                await deleteIds(MarketingDoiToken, records.doiTokens);
                await deleteIds(MarketingRfmSnapshot, records.rfmSnapshots);
                await deleteIds(MarketingSalesReplyPause, records.salesReplyPauses);
                await deleteIds(MarketingPortalMessage, records.portalMessages);
                await deleteIds(MarketingPushSubscription, records.pushSubscriptions);
                await deleteIds(MarketingHoldoutAssignment, records.holdoutAssignments);
                await deleteIds(MarketingDispatchDeadLetter, records.deadLetters);
                await deleteIds(MarketingMigrationItem, records.migrationItems);
                await deleteIds(MarketingShadowRunEntry, records.shadowRuns);
                if (records.personIds.length > 0) {
                    const eraseScope = scopeWhere(request.scope);
                    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
                    await ownerEm.nativeDelete(MarketingInvoiceGuardState, { ...eraseScope, subjectEntityId: { $in: records.personIds } });
                    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
                    await ownerEm.nativeDelete(MarketingSunsetState, { ...eraseScope, subjectEntityId: { $in: records.personIds } });
                    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
                    await ownerEm.nativeDelete(MarketingAdSyncMembership, { ...eraseScope, subjectEntityId: { $in: records.personIds } });
                    const exports = await findWithDecryption(ownerEm, MarketingGdprAuditExport, { ...eraseScope, subjectEntityId: { $in: records.personIds } }, undefined, decryptScope(request.scope));
                    for (const row of exports)
                        ownerEm.remove(row);
                    if (exports.length > 0)
                        await ownerEm.flush();
                }
                const unusedCoupons = records.issuedCoupons.filter((row) => !row.orderId && !row.redeemedAt);
                await deleteIds(MarketingIssuedCoupon, unusedCoupons);
                for (const coupon of records.issuedCoupons) {
                    if (coupon.orderId || coupon.redeemedAt)
                        coupon.contactId = '00000000-0000-4000-8000-000000000000';
                }
                for (const consent of records.consents) {
                    if (consent.state !== 'unsubscribed')
                        consent.state = 'unsubscribed';
                }
                for (const send of records.messageSends) {
                    send.subjectEntityId = null;
                    send.suppressionReason = null;
                }
                for (const evt of records.messageSendEvents)
                    evt.linkUrl = null;
                for (const run of records.campaignRuns) {
                    run.status = 'exited';
                    run.subjectEntityId = null;
                    run.triggerContext = null;
                }
                if (request.scope.organizationId) {
                    for (const email of records.emails) {
                        const existing = await findOneWithDecryption(ownerEm, MarketingEmailSuppression, {
                            tenantId: request.scope.tenantId,
                            organizationId: request.scope.organizationId,
                            emailHash: { $in: marketingEmailHashCandidates(email) },
                        }, undefined, { tenantId: request.scope.tenantId, organizationId: request.scope.organizationId });
                        if (!existing) {
                            ownerEm.persist(ownerEm.create(MarketingEmailSuppression, {
                                tenantId: request.scope.tenantId,
                                organizationId: request.scope.organizationId,
                                emailHash: marketingEmailHash(email),
                                reason: 'manual',
                                source: 'privacy_erase',
                            }));
                        }
                    }
                    for (const personId of records.personIds) {
                        await ownerEm.execute(`insert into marketing_subject_erasures (tenant_id, organization_id, subject_entity_id, erased_at)
               values (?, ?, ?, ?)
               on conflict (tenant_id, organization_id, subject_entity_id) do nothing`, [request.scope.tenantId, request.scope.organizationId, personId, new Date()]);
                    }
                }
                await ownerEm.flush();
                return {
                    deleted: deletedRefs.length,
                    anonymized: anonymizedRefs.length,
                    retained,
                    touched,
                    filesToDelete: [],
                    deletedRefs,
                    anonymizedRefs,
                    blockers: [],
                    tableBreakdown,
                };
            };
            if (!opts.dryRun && opts.execution?.withReceipt) {
                return opts.execution.withReceipt('erase', (tx) => runErase(tx));
            }
            return runErase(em);
        },
        async pruneExpired(scope, olderThan, opts) {
            if (!scope.tenantId || opts.limit <= 0)
                return { deleted: 0, anonymized: 0, done: true };
            const base = scopeWhere(scope);
            const sends = await findWithDecryption(em, MarketingMessageSend, { ...base, sentAt: { $lt: olderThan } }, { limit: opts.limit + 1 }, decryptScope(scope));
            const inbound = await findWithDecryption(em, MarketingInboundRequest, { ...base, receivedAt: { $lt: olderThan } }, { limit: opts.limit + 1 }, decryptScope(scope));
            const scores = await findWithDecryption(em, MarketingCustomerScoreEntry, { ...base, occurredAt: { $lt: olderThan } }, { limit: opts.limit + 1 }, decryptScope(scope));
            const done = sends.length <= opts.limit && inbound.length <= opts.limit && scores.length <= opts.limit;
            const sendBatch = sends.slice(0, opts.limit);
            const inboundBatch = inbound.slice(0, opts.limit);
            const scoreBatch = scores.slice(0, opts.limit);
            if (!opts.dryRun) {
                if (sendBatch.length > 0) {
                    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
                    await em.nativeUpdate(MarketingMessageSend, { id: { $in: sendBatch.map((row) => row.id) } }, { subjectEntityId: null, suppressionReason: null });
                }
                if (inboundBatch.length > 0) {
                    for (const row of inboundBatch)
                        em.remove(row);
                    await em.flush();
                }
                if (scoreBatch.length > 0) {
                    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
                    await em.nativeDelete(MarketingCustomerScoreEntry, { id: { $in: scoreBatch.map((row) => row.id) } });
                }
            }
            return {
                deleted: inboundBatch.length + scoreBatch.length,
                anonymized: sendBatch.length,
                done,
            };
        },
    };
}
export function createMarketingAutomationPostEraseHandler(em: EntityManager): PrivacyHandler {
    return {
        async exportSubject() {
            return { sections: [] };
        },
        async postErase(context: PrivacyPostEraseContext, opts: PrivacyEraseOptions): Promise<PrivacyEraseResult> {
            const base = scopeWhere(context.scope);
            const lists = await findWithDecryption(em, MarketingStaticList, { ...base, deletedAt: null }, undefined, decryptScope(context.scope));
            let updated = 0;
            if (!opts.dryRun) {
                for (const list of lists) {
                    const count = await em.count(MarketingStaticListMember, { ...base, listId: list.id });
                    if (list.memberCount !== count) {
                        list.memberCount = count;
                        updated += 1;
                    }
                }
                const unused = await findWithDecryption(em, MarketingIssuedCoupon, {
                    ...base,
                    redeemedAt: null,
                    orderId: null,
                    expiresAt: { $lt: new Date() },
                }, undefined, decryptScope(context.scope));
                if (unused.length > 0) {
                    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
                    await em.nativeDelete(MarketingIssuedCoupon, { id: { $in: unused.map((row) => row.id) } });
                }
                if (context.scope.tenantId && context.scope.organizationId) {
                    const { removeAdMembershipsForSubject } = await import("./ad-sync.js");
                    for (const subject of context.subjects ?? []) {
                        if (subject.kind === 'customers:person' && subject.id) {
                            await removeAdMembershipsForSubject(em, {
                                tenantId: context.scope.tenantId,
                                organizationId: context.scope.organizationId,
                            }, subject.id);
                        }
                    }
                }
                if (context.scope.tenantId && context.scope.organizationId) {
                    const { eraseReplayEnvelopesForScope } = await import("./dead-letter.js");
                    await eraseReplayEnvelopesForScope(em, {
                        tenantId: context.scope.tenantId,
                        organizationId: context.scope.organizationId,
                    });
                }
                await em.flush();
            }
            return {
                deleted: 0,
                anonymized: updated,
                retained: [],
                touched: [],
                filesToDelete: [],
                blockers: [],
            };
        },
    };
}
