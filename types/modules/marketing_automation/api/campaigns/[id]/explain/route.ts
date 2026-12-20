import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { createLogger } from "@open-mercato/shared/lib/logger";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import type { ConditionExpression } from "@open-mercato/core/modules/business_rules/lib/expression-evaluator";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaign, MarketingCampaignRun, MarketingSalesReplyPause } from "../../../../data/entities.js";
import { readDefinition } from "../../../../lib/dispatcher.js";
import { explainDelivery } from "../../../../lib/engine/explain.js";
import { frequencyWindowStart, preferenceCap } from "../../../../lib/engine/gates.js";
import { buildSubjectDocument, loadSubjectTimeZone } from "../../../../lib/subject-document.js";
import { loadTierThresholds } from "../../../../lib/tiers.js";
import { loadContactPreference } from "../../../../lib/preferences.js";
import { loadOpenServiceCases } from "../../../../lib/service-guard-read.js";
import { matchingServiceCases, resolveServiceGuard } from "../../../../lib/engine/service-guard.js";
import { isSuppressedByConsent } from "../../../../lib/consent.js";
import { loadConsentPolicy } from "../../../../lib/consent-policy.js";
import { countSendsSince } from "../../../../lib/runs.js";
import { mayReadSubjectPii, readPathUuid } from "../../../shared.js";
import { resolveHoldoutSuppression } from "../../../../lib/holdout.js";
import { loadExplainableSto } from "../../../../lib/analytics/sto.js";
/**
 * Why this customer would, or would not, receive this campaign right now.
 *
 * The first question support asks — "why didn't they get it?" — and the only one the module had no answer for. The
 * results screen says how many were suppressed and the run list says what happened to a run that STARTED; neither
 * answers the case where nothing happened at all, which is the case people actually ring up about.
 *
 * Every gate involved already runs on the send path. This endpoint reads the same facts the dispatcher reads and
 * asks the same pure functions, so its answer cannot drift from what the engine would do — the module's rule about
 * never explaining the engine with a second implementation applies here more than anywhere.
 *
 * Behind `runs.view`: this is a statement about one named customer's consent, their own frequency preference and
 * their timezone, which is the same class of fact the run list already discloses to the same people.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view'] },
};
export const metadata = routeMetadata;
const logger = createLogger('marketing_automation');
const bodySchema = z.object({ subjectEntityId: z.string().uuid() });
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    /**
     * A scope that cannot be resolved is a 400, never a 401.
     *
     * `apiFetch` reads 401 as an expired session: it refreshes, succeeds, returns to the same page and
     * refreshes again — so answering 401 for "All organizations" did not fail, it looped for ever. The
     * resolver also recovers the actor's own organization where that is still the actor's tenant, which is
     * what keeps a super-admin's own configuration visible instead of unreachable.
     */
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const campaignId = readPathUuid(req, 2);
    if (!campaignId)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Name the customer to explain', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const now = new Date();
    const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: campaignId, ...scope, deletedAt: null }, undefined, scope);
    if (!campaign)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const customer = await findOneWithDecryption(em, CustomerEntity, { id: parsed.data.subjectEntityId, ...scope, deletedAt: null }, undefined, scope);
    if (!customer)
        return NextResponse.json({ error: 'No such customer' }, { status: 404 });
    const definition = readDefinition(campaign);
    const policy = {
        frequencyCap: definition.sendPolicy?.frequencyCap ?? null,
        quietHours: definition.sendPolicy?.quietHours ?? null,
        optimizeSendTime: definition.sendPolicy?.optimizeSendTime ?? false,
        sendHour: definition.sendPolicy?.sendHour ?? null,
    };
    /**
     * Answering ANYTHING about a named customer needs the grant that protects them.
     *
     * This route exists to answer a question about one person, and answering it means building their
     * decrypted subject document and evaluating the campaign's own audience against it. That audience is
     * an author-controlled predicate over any field in the document, and the same `campaigns.manage`
     * that saves it reads the verdict back — so the single boolean this returns is a one-bit oracle over
     * the whole record. Degrading the response would withhold nothing, and there is nothing to simulate
     * without the customer, so this refuses.
     */
    if (!await mayReadSubjectPii(container, auth)) {
        return NextResponse.json({
            error: 'Reading this customer needs the customers.people.view permission',
            code: 'marketing_automation.errors.subjectReadForbidden',
        }, { status: 403 });
    }
    const tierThresholds = await loadTierThresholds(container, scope);
    const consentPolicy = await loadConsentPolicy(container, em, scope);
    const [subject, preference, suppressed, timeZone] = await Promise.all([
        buildSubjectDocument(em, customer.id, scope, {}, now, { tierThresholds }),
        loadContactPreference(em, scope, customer.id),
        isSuppressedByConsent(em, customer.id, scope, 'email', {
            unrecordedAllowsSending: consentPolicy.unrecordedConsentAllowsSending,
        }),
        loadSubjectTimeZone(em, customer.id, scope, container),
    ]);
    /**
     * Two windows, counted separately and never merged.
     *
     * The campaign's cap and the customer's own weekly limit each have an exact answer only as written — "three a
     * week" and "two a day" cannot be combined into one number without inventing a rule neither of them stated.
     */
    const ownCap = preferenceCap(preference);
    const [sentInCampaignWindow, sentInPreferenceWindow] = await Promise.all([
        policy.frequencyCap
            ? countSendsSince(em, customer.id, scope, frequencyWindowStart(now, policy.frequencyCap))
            : Promise.resolve(0),
        ownCap
            ? countSendsSince(em, customer.id, scope, frequencyWindowStart(now, ownCap))
            : Promise.resolve(0),
    ]);
    const exitedRun = await findOneWithDecryption(em, MarketingCampaignRun, { campaignId, subjectEntityId: customer.id, ...scope, status: 'exited' }, { orderBy: { completedAt: 'DESC' } }, scope);
    const salesReplyPause = await findOneWithDecryption(em, MarketingSalesReplyPause, {
        campaignId,
        subjectEntityId: customer.id,
        ...scope,
        resumedAt: null,
    }, { orderBy: { pausedAt: 'DESC' } }, scope);
    const servicePolicy = resolveServiceGuard(null, {
        enabled: definition.sendPolicy?.serviceGuard,
        holdDays: definition.sendPolicy?.serviceGuardHoldDays,
        behavior: definition.sendPolicy?.serviceGuardBehavior,
    });
    const openCases = matchingServiceCases(servicePolicy, await loadOpenServiceCases(em, scope, customer.id));
    const serviceCase = openCases[0] ?? null;
    const holdout = await resolveHoldoutSuppression(em, scope, customer.id, now, { campaignId, purpose: 'promotional' });
    const sto = await loadExplainableSto(em, scope, { subjectEntityId: customer.id, campaignId });
    const explanation = explainDelivery({
        subject,
        audience: (definition.audience ?? null) as ConditionExpression | null,
        policy,
        facts: {
            suppressed,
            preference,
            sentInCampaignWindow,
            sentInPreferenceWindow,
            timeZone,
            serviceGuard: serviceCase
                ? { active: true, label: serviceCase.label, kind: serviceCase.kind, openedAt: serviceCase.openedAt }
                : { active: false },
            holdout: {
                held: holdout.held,
                name: holdout.holdout?.name ?? null,
                endsAt: holdout.holdout?.endsAt?.toISOString() ?? null,
            },
            sto: { hour: sto.hour, explanation: sto.explanation, filteredMppOpens: sto.filteredMppOpens },
        },
        now,
        logger,
        exit: exitedRun
            ? {
                matched: true,
                matchedAt: exitedRun.completedAt?.toISOString() ?? null,
                stepId: exitedRun.currentStepId ?? null,
            }
            : null,
    });
    return NextResponse.json({
        campaign: { id: campaign.id, name: campaign.name, isEnabled: campaign.isEnabled },
        customer: { id: customer.id },
        /**
         * Whether the campaign is even running is part of the answer.
         *
         * A disabled campaign passes every gate below and still sends nothing, which is by far the most common real
         * reason for "they didn't get it" — and a screen that reported six green gates without mentioning it would be
         * technically correct and actively misleading.
         */
        ...explanation,
        wouldSend: explanation.wouldSend && campaign.isEnabled && !salesReplyPause && !serviceCase,
        decidedBy: serviceCase
            ? 'serviceGuard'
            : salesReplyPause
                ? 'salesReplyPause'
                : campaign.isEnabled ? explanation.decidedBy : 'campaignDisabled',
        serviceGuard: serviceCase
            ? {
                active: true,
                reason: 'serviceGuard',
                kind: serviceCase.kind,
                label: serviceCase.label,
                openedAt: serviceCase.openedAt,
                href: serviceCase.href,
            }
            : { active: false },
        salesReplyPause: salesReplyPause
            ? {
                paused: true,
                reason: 'sales_reply_received',
                campaignId: campaign.id,
                campaignName: campaign.name,
                pausedAt: salesReplyPause.pausedAt.toISOString(),
                resumeAt: salesReplyPause.resumeAt?.toISOString() ?? null,
                messageUrl: salesReplyPause.messageUrl ?? null,
                reaction: salesReplyPause.reaction,
            }
            : null,
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run campaigns/id/explain",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Explain whether a named customer would receive this campaign now",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
