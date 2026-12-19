import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingCampaign } from "../../../../data/entities.js";
import { readDefinition } from "../../../../lib/dispatcher.js";
import { locateStep } from "../../../../lib/canvas/step-tree.js";
import { getMarketingStep } from "../../../../lib/engine/registry.js";
import { DEFAULT_RECOMMENDATION_COUNT, compileStepDocument, renderEmail } from "../../../../steps/send-email.js";
import { applyContentBlocks, loadContentBlocks, referencedBlockKeys } from "../../../../lib/content-blocks.js";
import { loadProductUrlTemplate, recommendForSubject, referencesRecommendations, renderRecommendationsHtml, } from "../../../../lib/recommendations.js";
import { buildSubjectDocument } from "../../../../lib/subject-document.js";
import { renderValuesFromDocument } from "../../../../lib/render-values.js";
import { resolvePreferencesUrl } from "../../../../lib/preferences-link.js";
import { loadTierThresholds } from "../../../../lib/tiers.js";
import type { AutomationContext } from "../../../../lib/engine/types.js";
import { mayReadSubjectPii, readPathUuid } from "../../../shared.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/**
 * Renders one message exactly as a send would, and returns it instead of sending it.
 *
 * The gap it closes: to see their own copy with the placeholders filled in, an author had to TEST SEND it to
 * themselves and go and look at their inbox. The journey preview shows which steps run and when, and the AI
 * drafting shows proposed copy, but neither shows the finished message — so the one thing an author most wants to
 * check before publishing was the one thing that needed an email round trip.
 *
 * **The same code path as a real send**, deliberately: `renderEmail` is shared with the sender and the test send,
 * because a second renderer would drift and a preview is trusted precisely where nobody can check it. Content
 * blocks and the recommendation block are resolved the way a real send resolves them, so what is shown includes
 * what those would insert.
 *
 * **Tracking is off.** There is no run to attribute an open to, and minting tracking URLs for a run that does not
 * exist would both lie in the markup and leave tokens pointing at nothing.
 *
 * Behind `campaigns.manage`, like the journey preview and for the same reason: choosing a customer and reading
 * their name and their recommendations off the rendered page is a disclosure, even though every value in it is
 * one the campaign would have sent them anyway.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
const bodySchema = z.object({
    stepId: z.string().min(1).max(128),
    /** Whose data to fill in. Optional: without one the placeholders resolve to nothing, which is also worth seeing. */
    subjectEntityId: z.string().uuid().nullish(),
    /**
     * Copy the author has not saved yet.
     *
     * The preview has to match the textarea, not the last save. Only the fields a message is made of
     * are accepted; anything else stays the stored step, so a draft cannot change who the step writes to.
     */
    variantId: z.string().trim().min(1).max(40).optional(),
    draftParams: z.object({
        subject: z.string().max(500).optional(),
        bodyHtml: z.string().max(200000).optional(),
        bodyText: z.string().max(200000).optional(),
        recommendationCount: z.coerce.number().int().min(1).max(10).optional(),
    }).optional(),
});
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
        return NextResponse.json({ error: 'Invalid request body', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const now = new Date();
    const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: campaignId, ...scope, deletedAt: null }, undefined, scope);
    if (!campaign)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const definition = readDefinition(campaign);
    const located = locateStep(definition.steps, parsed.data.stepId);
    if (!located)
        return NextResponse.json({ error: 'No such step' }, { status: 404 });
    const handler = getMarketingStep(located.step.type);
    if (handler?.channel !== 'email') {
        return NextResponse.json({ error: 'Only email steps can be rendered', code: 'marketing_automation.errors.renderNotEmail' }, { status: 400 });
    }
    const draft = parsed.data.draftParams;
    const params = handler.paramsSchema.safeParse({
        ...located.step.params,
        ...(draft?.subject !== undefined ? { subject: draft.subject } : {}),
        ...(draft?.bodyHtml !== undefined ? { bodyHtml: draft.bodyHtml } : {}),
        ...(draft?.bodyText !== undefined ? { bodyText: draft.bodyText } : {}),
        ...(draft?.recommendationCount !== undefined ? { recommendationCount: draft.recommendationCount } : {}),
    });
    if (!params.success) {
        // The same answer the test send gives, and for the same reason: "not filled in yet" is a state an author can
        // act on, while a rendering failure is not.
        return NextResponse.json({ error: 'This step is not filled in yet', code: 'marketing_automation.validation.invalidStepParams' }, { status: 400 });
    }
    /**
     * Rendering FOR a named customer needs the grant that protects them.
     *
     * With a subject, this route interpolates their own name, address and order history into the copy and
     * returns the result — `lib/interpolate.ts` resolves any context path, so the placeholder list is a hint
     * rather than a fence. `campaigns.manage` says somebody may write campaigns; `customers.people.view` says
     * they may read the CRM, and those are different permissions.
     *
     * Without it the subject is dropped rather than the request refused: the author still gets their copy back
     * with the placeholders unfilled, which is what this screen is for when nobody is named. The sibling
     * `preview` route withholds PII under this same gate and says so; this one was the inconsistency.
     */
    const mayReadSubject = parsed.data.subjectEntityId ? await mayReadSubjectPii(container, auth) : false;
    const tierThresholds = await loadTierThresholds(container, scope);
    const subject = parsed.data.subjectEntityId && mayReadSubject
        ? await buildSubjectDocument(em, parsed.data.subjectEntityId, scope, {}, now, { tierThresholds })
        : null;
    const context: AutomationContext = {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        eventId: 'marketing_automation.render_preview',
        occurredAt: now.toISOString(),
        dispatchDepth: 1,
        subjectEntityId: subject?.customer?.id ?? null,
        campaignId: campaign.id,
        trigger: {},
    };
    const chosen = parsed.data.variantId
        ? ((campaign.broadcastConfig as {
            abTest?: {
                variants?: Array<{
                    id?: string;
                    subject?: string;
                }>;
            };
        } | null)?.abTest?.variants ?? [])
            .find((entry) => entry.id === parsed.data.variantId)
        : undefined;
    if (parsed.data.variantId && !chosen?.subject) {
        return NextResponse.json({ error: 'Unknown variant', code: 'marketing_automation.validation.unknownVariant' }, { status: 400 });
    }
    const authored = await compileStepDocument(em, scope, params.data as {
        subject: string;
        bodyHtml?: string;
        emailDocument?: Parameters<typeof compileStepDocument>[2]['emailDocument'];
    }, subject?.customer?.locale ?? null);
    const stepParams = {
        ...(params.data as {
            subject: string;
            bodyHtml: string;
            bodyText?: string;
        }),
        subject: chosen?.subject ?? authored.subject,
        bodyHtml: authored.bodyHtml,
    };
    const [blocks, preferencesLink] = await Promise.all([
        loadContentBlocks(em, scope, referencedBlockKeys(stepParams.bodyHtml)),
        resolvePreferencesUrl(em, scope),
    ]);
    const bodyWithBlocks = applyContentBlocks(stepParams.bodyHtml, blocks);
    let recommendationsHtml = '';
    if (referencesRecommendations(bodyWithBlocks)) {
        const [items, urlTemplate] = await Promise.all([
            recommendForSubject(em, scope, context.subjectEntityId ?? null, DEFAULT_RECOMMENDATION_COUNT),
            loadProductUrlTemplate(container, scope),
        ]);
        recommendationsHtml = renderRecommendationsHtml(items, { urlTemplate });
    }
    /**
     * The customer's values, through the same mapper the send and the test send use.
     *
     * This route used to spread the WHOLE subject document into the context — every key, including ones no
     * placeholder advertises — which made the preview show more than a send could produce. Since
     * `lib/interpolate.ts` resolves any path it is handed, that turned `COPY_PLACEHOLDERS` into a hint rather
     * than a fence, and the preview was the optimistic one: it rendered "Welcome, Ada" for copy that went out
     * reading `Welcome, {{customer.displayName}}`.
     *
     * One mapper now, so a preview and a send cannot disagree in either direction.
     */
    const rendered = renderEmail({ ...stepParams, track: false }, context, { blocks, recommendationsHtml, values: renderValuesFromDocument(subject), preferencesUrl: preferencesLink });
    return NextResponse.json({
        stepId: located.step.id,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text ?? null,
        /**
         * Whether a customer's data went into it.
         *
         * Without a subject every placeholder resolves to nothing, and a screen that did not say so would let an
         * author conclude their interpolation is broken when they simply have not chosen anybody.
         */
        personalised: Boolean(subject?.customer),
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run campaigns/id/render",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Render a message exactly as a send would, without sending it",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
                { status: 409, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
