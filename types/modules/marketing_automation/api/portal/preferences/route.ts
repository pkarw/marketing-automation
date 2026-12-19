import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { createLogger } from "@open-mercato/shared/lib/logger";
import { reportError } from "@open-mercato/telemetry";
import { getCustomerAuthFromRequest } from "@open-mercato/core/modules/customer_accounts/lib/customerAuth";
import { loadConsentState, recordConsent } from "../../../lib/consent.js";
import { loadPreferenceSummary, normalizeLocale, saveContactPreference, MAX_PER_WEEK } from "../../../lib/preferences.js";
import { MarketingContactPreference } from "../../../data/entities.js";
import { recordSnoozeAudit } from "../../../lib/snooze.js";
import { MAX_PAUSE_DAYS } from "../../../lib/engine/gates.js";
import { enforceMarketingRateLimit, portalRateLimitConfig } from "../../../lib/rate-limit.js";
import { readBoundedJson } from "../../../lib/bounded-json.js";
import { markPrimarySticky } from "../../../lib/concurrency.js";
/**
 * The preference centre, for the recipient themselves.
 *
 * Authorised by the PORTAL session, and scoped to the customer that session is linked to — never to a
 * customer id in the request. A preference centre that took the subject from its input would let anybody
 * unsubscribe anybody, which is the one thing this page must not allow.
 *
 * Offers the middle ground consent does not have: "less often" and "not until then". That is the whole reason
 * it reduces unsubscribes — somebody who only wanted fewer emails has otherwise had to choose "none".
 */
const routeMetadata = {
    GET: { requireCustomerAuth: true, requireCustomerFeatures: ['portal.marketing.preferences.view'] },
    PUT: { requireCustomerAuth: true, requireCustomerFeatures: ['portal.marketing.preferences.manage'] },
    PATCH: { requireCustomerAuth: true, requireCustomerFeatures: ['portal.marketing.preferences.manage'] },
};
export const metadata = routeMetadata;
const logger = createLogger('marketing_automation');
const bodySchema = z.object({
    /** `true` subscribes, `false` unsubscribes. Absent leaves consent as it is. */
    subscribed: z.boolean().optional(),
    /** Messages per week, or null for "no limit of mine". */
    maxPerWeek: z.number().int().min(1).max(MAX_PER_WEEK).nullable().optional(),
    /** Days to pause for, or null to resume now. */
    pauseDays: z.number().int().min(0).max(MAX_PAUSE_DAYS).nullable().optional(),
    /**
     * The language to write to them in. Refused rather than normalised away if it is not a language tag: this
     * value ends up in audience comparisons, and a stored `english` would match nothing forever.
     */
    locale: z.string().trim().max(10).nullable().optional().refine((value) => value === undefined || value === null || normalizeLocale(value) !== null, { message: 'must be a language tag like en or en-GB' }),
});
/**
 * The PERSON this session belongs to, which is who consent is about.
 *
 * `customerEntityId` is the CRM *company* FK, and this route used to use it. Sends gate on the
 * person's entity id, so recording consent against the company meant a portal user who unsubscribed
 * kept receiving every campaign while this page told them they were unsubscribed — and every portal
 * user at that company shared, and overwrote, one consent row. A withdrawal of consent that does not
 * stop the mail is worse than no preference centre at all.
 *
 * An account with no linked person therefore gets 403 rather than a company-wide row: the question
 * "may we mail you" has no answer we are entitled to store for anybody else.
 */
async function resolveSubject(req: Request) {
    const auth = await getCustomerAuthFromRequest(req);
    if (!auth)
        return { error: NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 }) };
    /**
     * A 401 here is right, unlike on every staff route in this module.
     *
     * Those answer 400 through `organizationScopeRequiredResponse()`, because a staff caller can have "All
     * organizations" selected and a 401 sends `apiFetch` into a session-refresh loop. A portal session is not
     * that: `orgId` comes from the customer's own session, there is no scope to select, and an absent one means
     * the session is genuinely unusable.
     */
    if (!auth.personEntityId || !auth.tenantId || !auth.orgId) {
        return {
            error: NextResponse.json({ ok: false, error: 'This account is not linked to a person record', code: 'marketing_automation.errors.portalNotLinked' }, { status: 403 }),
        };
    }
    return {
        subjectEntityId: auth.personEntityId,
        // The portal session calls it `orgId`; every read and write in this module wants `organizationId`.
        scope: { tenantId: auth.tenantId, organizationId: auth.orgId },
    };
}
export async function GET(req: Request) {
    const resolved = await resolveSubject(req);
    if ('error' in resolved)
        return resolved.error;
    const { subjectEntityId, scope } = resolved;
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const [consent, preference] = await Promise.all([
        loadConsentState(em, subjectEntityId, scope, 'email'),
        loadPreferenceSummary(em, scope, subjectEntityId),
    ]);
    const row = await em.findOne(MarketingContactPreference, { ...scope, subjectEntityId });
    const { listBrandMappings } = await import("../../../lib/brands.js");
    const brands = await listBrandMappings(em, scope);
    return NextResponse.json({
        ok: true,
        /**
         * Null means nothing is on record, which this module treats as permitted — so the page can say "you are
         * subscribed" without claiming the customer ever said so.
         */
        consent,
        preference,
        portal: {
            consentPortal: row?.consentPortal ?? null,
            snoozedUntil: row?.snoozedUntil ? row.snoozedUntil.toISOString() : null,
            preferredLocale: row?.preferredLocale ?? row?.locale ?? null,
            subscribedTopicListIds: row?.subscribedTopicListIds ?? [],
        },
        limits: { maxPerWeek: MAX_PER_WEEK, maxPauseDays: MAX_PAUSE_DAYS },
        brands: brands.switcherVisible ? brands.channels.map((channel) => ({ salesChannelId: channel.salesChannelId, name: channel.name })) : [],
    });
}
const patchSchema = z.object({
    consentEmail: z.boolean().optional(),
    consentSms: z.boolean().optional(),
    consentPortal: z.boolean().optional(),
    snoozeDays: z.number().int().min(0).max(30).nullable().optional(),
    preferredLocale: z.string().trim().max(10).nullable().optional(),
    subscribedTopicListIds: z.array(z.string().uuid()).max(50).optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
    unsubscribeAllBrands: z.boolean().optional(),
});
export async function PATCH(req: Request) {
    const resolved = await resolveSubject(req);
    if ('error' in resolved)
        return resolved.error;
    const { subjectEntityId, scope } = resolved;
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: portalRateLimitConfig,
        namespace: 'portal-preferences',
        credential: subjectEntityId,
        errorMessage: 'Too many preference updates',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const bounded = await readBoundedJson(req);
    if (!bounded.ok)
        return bounded.response;
    const parsed = patchSchema.safeParse(bounded.value);
    if (!parsed.success) {
        return NextResponse.json({ ok: false, error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = container.resolve<EntityManager>('em');
    const now = new Date();
    if (parsed.data.unsubscribeAllBrands) {
        await recordConsent(em, {
            scope,
            subjectEntityId,
            channel: 'email',
            state: 'unsubscribed',
            source: 'customer',
            now,
        });
    }
    if (parsed.data.consentEmail !== undefined) {
        await recordConsent(em, {
            scope,
            subjectEntityId,
            channel: 'email',
            state: parsed.data.consentEmail ? 'subscribed' : 'unsubscribed',
            source: 'customer',
            now,
        });
    }
    if (parsed.data.consentSms !== undefined) {
        await recordConsent(em, {
            scope,
            subjectEntityId,
            channel: 'sms',
            state: parsed.data.consentSms ? 'subscribed' : 'unsubscribed',
            source: 'customer',
            now,
        });
    }
    if (parsed.data.consentPortal !== undefined) {
        await recordConsent(em, {
            scope,
            subjectEntityId,
            channel: 'portal',
            state: parsed.data.consentPortal ? 'subscribed' : 'unsubscribed',
            source: 'customer',
            now,
        });
    }
    let row = await em.findOne(MarketingContactPreference, { ...scope, subjectEntityId });
    if (!row) {
        row = em.create(MarketingContactPreference, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            subjectEntityId,
            source: 'portal',
            createdAt: now,
            updatedAt: now,
        });
        em.persist(row);
    }
    if (parsed.data.consentPortal !== undefined)
        row.consentPortal = parsed.data.consentPortal ? 'subscribed' : 'unsubscribed';
    if (parsed.data.snoozeDays === null || parsed.data.snoozeDays === 0) {
        row.snoozedUntil = null;
        row.pausedUntil = null;
        await recordSnoozeAudit(em, scope, subjectEntityId, false, now);
    }
    else if (typeof parsed.data.snoozeDays === 'number') {
        const until = new Date(now.getTime() + parsed.data.snoozeDays * 86400000);
        row.snoozedUntil = until;
        row.pausedUntil = until;
        await recordSnoozeAudit(em, scope, subjectEntityId, true, now);
    }
    if (parsed.data.preferredLocale !== undefined)
        row.preferredLocale = parsed.data.preferredLocale;
    if (parsed.data.subscribedTopicListIds)
        row.subscribedTopicListIds = parsed.data.subscribedTopicListIds;
    row.source = 'portal';
    row.updatedAt = now;
    await em.flush();
    markPrimarySticky();
    return NextResponse.json({
        ok: true,
        portal: {
            consentPortal: row.consentPortal ?? null,
            snoozedUntil: row.snoozedUntil ? row.snoozedUntil.toISOString() : null,
            preferredLocale: row.preferredLocale ?? null,
            subscribedTopicListIds: row.subscribedTopicListIds ?? [],
        },
    });
}
export async function PUT(req: Request) {
    const resolved = await resolveSubject(req);
    if ('error' in resolved)
        return resolved.error;
    const { subjectEntityId, scope } = resolved;
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: portalRateLimitConfig,
        namespace: 'portal-preferences',
        credential: subjectEntityId,
        errorMessage: 'Too many preference updates',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const bounded = await readBoundedJson(req);
    if (!bounded.ok)
        return bounded.response;
    const parsed = bodySchema.safeParse(bounded.value);
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return NextResponse.json({
            ok: false,
            error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
            code: 'marketing_automation.validation.invalidPayload',
        }, { status: 400 });
    }
    const em = container.resolve<EntityManager>('em');
    const now = new Date();
    try {
        if (parsed.data.subscribed !== undefined) {
            /**
             * Recorded with source `customer`, which is what makes the consent provably first-party.
             *
             * The same append-only trail as a one-click unsubscribe: the state row is what the send gate reads, the
             * event row is the evidence of who said what and when.
             */
            await recordConsent(em, {
                scope,
                subjectEntityId,
                channel: 'email',
                state: parsed.data.subscribed ? 'subscribed' : 'unsubscribed',
                // `customer` is the consent vocabulary's word for "the person themselves said so", which is exactly
                // what a portal session proves — and reusing it keeps one source list rather than two.
                source: 'customer',
                now,
            });
        }
        if (parsed.data.maxPerWeek !== undefined
            || parsed.data.pauseDays !== undefined
            || parsed.data.locale !== undefined) {
            await saveContactPreference(em, scope, subjectEntityId, {
                maxPerWeek: parsed.data.maxPerWeek,
                pauseDays: parsed.data.pauseDays,
                locale: parsed.data.locale,
                source: 'portal',
            }, now);
        }
        markPrimarySticky();
        return NextResponse.json({
            ok: true,
            consent: await loadConsentState(em, subjectEntityId, scope, 'email'),
            // Read back rather than assembled from the write: the stored row is what the send gate will see, and a
            // response built from the input would hide a value that was normalised or dropped on the way in.
            preference: await loadPreferenceSummary(em, scope, subjectEntityId),
        });
    }
    catch (error) {
        logger.error('[internal] marketing portal preference save failed', {
            error: error instanceof Error ? error.message : String(error),
        });
        reportError(error, { module: 'marketing_automation', code: 'marketing_automation.portal_preference_failed' });
        return NextResponse.json({ ok: false, error: 'Could not save your preferences', code: 'marketing_automation.errors.preferenceSaveFailed' }, { status: 500 });
    }
}
export const openApi = {
    GET: {
        summary: 'The signed-in customer own marketing preferences',
        description: 'Portal session only, and always scoped to the customer that session is linked to — never to an id in the request.',
        tags: ['Marketing Automation'],
        responses: { 200: { description: 'Consent, preference and the limits the form should offer' }, 401: { description: 'No portal session' } },
    },
    PUT: {
        summary: 'Update the signed-in customer own marketing preferences',
        description: 'Consent is recorded with source `portal` on the same append-only trail as a one-click unsubscribe. The frequency preference and the pause are the middle ground consent lacks, which is what makes this page reduce unsubscribes rather than collect them.',
        tags: ['Marketing Automation'],
        responses: { 200: { description: 'The stored preferences' }, 400: { description: 'Invalid payload' }, 401: { description: 'No portal session' } },
    },
};
