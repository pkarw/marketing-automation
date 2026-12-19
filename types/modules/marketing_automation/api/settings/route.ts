import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { normalizeTierThresholds } from "../../lib/engine/tiers.js";
import { TIER_CONFIG_NAME } from "../../lib/tiers.js";
import { PRODUCT_URL_TEMPLATE_CONFIG } from "../../lib/recommendations.js";
import { BRAND_VOICE_CONFIG } from "../../lib/ai-copy.js";
import { REFERRAL_URL_TEMPLATE_CONFIG } from "../../lib/referrals.js";
import { LEAD_ROUTING_CONFIG } from "../../lib/lead-routing.js";
import { AUTO_APPLY_CONFIG_NAME, AUTO_APPLY_MARGIN_CONFIG_NAME } from "../../lib/auto-winner.js";
import { VALUE_HORIZON_CONFIG_NAME } from "../../lib/value-horizon.js";
import { DEFAULT_WINNER_METRIC, WINNER_METRIC_CONFIG_NAME } from "../../lib/winner-metric.js";
import { PAUSE_ON_OPEN_DEAL_CONFIG } from "../../lib/deal-guard-policy.js";
import { ATTRIBUTION_CONFIG_KEY, DEFAULT_ATTRIBUTION_CONFIG, DEFAULT_SALES_REPLY_PAUSE_CONFIG, SALES_REPLY_PAUSE_CONFIG_KEY, readAttributionConfig, readSalesReplyPauseConfig, } from "../../lib/attribution-config.js";
import { CONSENT_POLICY_LEGACY_CONFIG, CONSENT_POLICY_VERSION, CONSENT_POLICY_VERSION_CONFIG, UNRECORDED_CONSENT_CONFIG, resolveConsentPolicy, } from "../../lib/consent-policy.js";
import type { EntityManager } from "@mikro-orm/postgresql";
import { DEFAULT_VALUE_HORIZON_YEARS } from "../../lib/engine/rfm.js";
import { DEFAULT_WINNER_MARGIN } from "../../lib/engine/auto-winner.js";
/**
 * The module's per-tenant settings.
 *
 * Two values that were already read by the engine and could not be written by anybody: the loyalty
 * ladder and the product URL template. A setting the code honours but no screen can change is the same
 * defect as a step nothing can author — it looks configurable and is not.
 */
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    /**
     * `campaigns.manage`, not an invented `marketing_automation.manage`.
     *
     * The id used here was never declared in `acl.ts`, so it could only ever be satisfied by a superadmin or by the
     * `marketing_automation.*` wildcard the seeded admin role happens to hold — a hand-built role could not be
     * granted it at all, because the role editor lists declared features. Fails closed, so nothing was exposed;
     * it was simply a permission nobody could be given on purpose.
     */
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
const MODULE_ID = 'marketing_automation';
/**
 * A URL template an operator may save, checked for its SCHEME.
 *
 * Both templates required a placeholder and accepted any scheme, so `javascript:alert(1)?sku={sku}` passed —
 * and then went into a link in a customer's email and into the recommendation block the admin previews. The
 * module already refuses a `javascript:` tracking target for exactly this reason
 * (`isSafeRedirectTarget`); a template is the same hazard one step earlier, where an operator typed it
 * instead of an author.
 *
 * The placeholder is substituted before parsing, because `{sku}` is not valid in a URL and the template is
 * not one until it is filled. A relative template is accepted: a shop whose storefront is the same origin
 * writes `/p/{sku}`, and that carries no scheme to abuse.
 */
function isHttpUrlTemplate(value: string): boolean {
    if (value === '')
        return true;
    const filled = value.replace(/\{[a-z]+\}/gi, 'x');
    if (filled.startsWith('/'))
        return true;
    try {
        const url = new URL(filled);
        return url.protocol === 'http:' || url.protocol === 'https:';
    }
    catch {
        return false;
    }
}
const bodySchema = z.object({
    /**
     * Where a product can be looked at. `{sku}` is required, since a template without it would produce
     * the same link for every product — worse than no link, because it looks like it works.
     */
    productUrlTemplate: z.string().trim().max(500)
        .refine((value) => value === '' || value.includes('{sku}'), { message: 'must contain {sku}' })
        .refine(isHttpUrlTemplate, { message: 'must be an http or https URL' })
        .optional(),
    /**
     * How this shop writes, in the operator's own words, handed to the model on every draft.
     *
     * A paragraph rather than a set of toggles: "warm, never pushy, we say 'delivery' not 'shipping'" is
     * something an operator can write and a model can follow, and no enum would have held it.
     */
    brandVoice: z.string().trim().max(1000).optional(),
    /** Where a shared referral link should point. `{code}` is required, for the same reason as the product one. */
    referralUrlTemplate: z.string().trim().max(500)
        .refine((value) => value === '' || value.includes('{code}'), { message: 'must contain {code}' })
        .refine(isHttpUrlTemplate, { message: 'must be an http or https URL' })
        .optional(),
    /**
     * The sales reps new leads are shared between, as user ids.
     *
     * Ids only: a name or an address copied in here would go stale the day somebody changes theirs, and the
     * staff directory already answers both questions from the id.
     */
    leadRoutingUserIds: z.array(z.string().uuid()).max(100).optional(),
    loyaltyTiers: z.array(z.object({
        key: z.string().trim().min(1).max(50),
        minPoints: z.coerce.number().int().min(0),
    })).max(10).optional(),
    /**
     * Whether a decisive A/B result may rewrite the campaign with nobody watching.
     *
     * Off until somebody says otherwise: promoting a winner changes what customers receive, which this module
     * otherwise reserves for a person.
     */
    autoApplySplitWinner: z.boolean().optional(),
    /**
     * How much better the winner must be, as a PROPORTION of the runner-up's click rate.
     *
     * Bounded at 0.05 because below that the margin stops being a guard against noise, and at 5 because a
     * requirement to be six times better is a requirement never to conclude anything.
     */
    autoApplySplitWinnerMargin: z.coerce.number().min(0.05).max(5).optional(),
    /**
     * Whether an A/B test is decided on clicks or on attributed revenue.
     *
     * The same setting governs the suggestion on the results screen and the unattended promotion, because one
     * question answered two ways is how somebody is shown one winner and has a different one applied for them.
     */
    splitWinnerMetric: z.enum(['clicks', 'revenue']).optional(),
    /** How many years a value projection looks ahead. Bounded: a projection is only as good as its cadence. */
    valueHorizonYears: z.coerce.number().min(0.5).max(5).optional(),
    /**
     * Whether a customer with no consent row may still be emailed.
     *
     * New installations start at false. Saving this — either way — clears the upgrade banner, because
     * the operator has now answered the question the migration asked for them.
     */
    unrecordedConsentAllowsSending: z.boolean().optional(),
    /** Tenant default for pausing promotional sends while an open deal exists. Off when omitted on read. */
    pauseOnOpenDeal: z.boolean().optional(),
    attributionConfig: z.object({
        model: z.enum(['first_touch', 'last_touch', 'linear']).optional(),
        emailClickDays: z.coerce.number().int().min(1).max(90).optional(),
        emailOpenEnabled: z.boolean().optional(),
        emailOpenDays: z.coerce.number().int().min(1).max(14).optional(),
        smsClickHours: z.coerce.number().int().min(1).max(168).optional(),
        dealDays: z.coerce.number().int().min(7).max(180).optional(),
        formDays: z.coerce.number().int().min(1).max(180).optional(),
        revenueMode: z.enum(['net_paid', 'gross_placed']).optional(),
    }).optional(),
    enterpriseReview: z.boolean().optional(),
    requireDifferentReviewer: z.boolean().optional(),
    approvalsWorkflowBridge: z.boolean().optional(),
    serviceGuardConfig: z.object({
        enabled: z.boolean().optional(),
        onOpenReturn: z.boolean().optional(),
        onOpenWarranty: z.boolean().optional(),
        behavior: z.enum(['hold', 'skip', 'exit']).optional(),
        holdDays: z.coerce.number().int().min(1).max(90).optional(),
    }).optional(),
    salesReplyAutoPauseConfig: z.object({
        enabled: z.boolean().optional(),
        scope: z.enum(['person', 'company']).optional(),
        reaction: z.enum(['pause', 'exit']).optional(),
        pauseDays: z.coerce.number().int().min(1).max(180).optional(),
    }).optional(),
});
type ConfigScope = {
    tenantId?: string | null;
    organizationId?: string | null;
};
/**
 * The service's real signature, and the asymmetry is worth naming: `getValue` takes the scope inside an
 * OPTIONS object while `setValue` takes it positionally. Writing per tenant and reading instance-wide is
 * the mistake it invites, and it is silent — the read just returns the default.
 */
type ModuleConfigLike = {
    getValue<T = unknown>(moduleId: string, name: string, options?: {
        defaultValue?: T | null;
        scope?: ConfigScope;
    }): Promise<T | null>;
    setValue(moduleId: string, name: string, value: unknown, scope?: ConfigScope): Promise<unknown>;
};
async function resolve(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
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
        return { error: organizationScopeRequiredResponse() };
    const container = await createRequestContainer();
    let service: ModuleConfigLike;
    try {
        service = container.resolve<ModuleConfigLike>('moduleConfigService');
    }
    catch {
        // The engine treats a missing config service as "use the defaults"; a settings screen cannot, so it
        // says so rather than silently accepting a save that goes nowhere.
        return { error: NextResponse.json({ error: 'Configuration service unavailable', code: 'marketing_automation.errors.configUnavailable' }, { status: 503 }) };
    }
    return { service, container, scope: { tenantId: auth.tenantId, organizationId } };
}
export async function GET(req: Request) {
    const resolved = await resolve(req);
    if ('error' in resolved)
        return resolved.error;
    const { service, scope, container } = resolved;
    const em = container.resolve<EntityManager>('em');
    const policy = await resolveConsentPolicy(service, em, {
        tenantId: scope.tenantId ?? '',
        organizationId: scope.organizationId ?? '',
    });
    const [template, tiers, brandVoice, referralTemplate, routingPool, autoApply, autoApplyMargin, horizon, winnerMetric, pauseOnOpenDeal, attributionConfig, salesReplyAutoPauseConfig] = await Promise.all([
        service.getValue<unknown>(MODULE_ID, PRODUCT_URL_TEMPLATE_CONFIG, { scope }),
        service.getValue<unknown>(MODULE_ID, TIER_CONFIG_NAME, { scope }),
        service.getValue<unknown>(MODULE_ID, BRAND_VOICE_CONFIG, { scope }),
        service.getValue<unknown>(MODULE_ID, REFERRAL_URL_TEMPLATE_CONFIG, { scope }),
        service.getValue<unknown>(MODULE_ID, LEAD_ROUTING_CONFIG, { scope }),
        service.getValue<unknown>(MODULE_ID, AUTO_APPLY_CONFIG_NAME, { scope }),
        service.getValue<unknown>(MODULE_ID, AUTO_APPLY_MARGIN_CONFIG_NAME, { scope }),
        service.getValue<unknown>(MODULE_ID, VALUE_HORIZON_CONFIG_NAME, { scope }),
        service.getValue<unknown>(MODULE_ID, WINNER_METRIC_CONFIG_NAME, { scope }),
        service.getValue<unknown>(MODULE_ID, PAUSE_ON_OPEN_DEAL_CONFIG, { defaultValue: false, scope }),
        service.getValue<unknown>(MODULE_ID, ATTRIBUTION_CONFIG_KEY, { scope }),
        service.getValue<unknown>(MODULE_ID, SALES_REPLY_PAUSE_CONFIG_KEY, { scope }),
    ]);
    const readNumber = (value: unknown, fallback: number): number => {
        const parsed = typeof value === 'number' ? value : Number(value);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
    };
    return NextResponse.json({
        productUrlTemplate: typeof template === 'string' ? template : '',
        brandVoice: typeof brandVoice === 'string' ? brandVoice : '',
        referralUrlTemplate: typeof referralTemplate === 'string' ? referralTemplate : '',
        leadRoutingUserIds: Array.isArray(routingPool)
            ? routingPool.filter((entry): entry is string => typeof entry === 'string')
            : [],
        // Normalised on the way out as well as in, so the screen shows the ladder the engine will use
        // rather than whatever shape happens to be stored.
        loyaltyTiers: normalizeTierThresholds(tiers),
        // The defaults are returned rather than nulls, so the screen shows what the engine will actually do.
        autoApplySplitWinner: autoApply === true || autoApply === 'true',
        autoApplySplitWinnerMargin: readNumber(autoApplyMargin, DEFAULT_WINNER_MARGIN),
        valueHorizonYears: readNumber(horizon, DEFAULT_VALUE_HORIZON_YEARS),
        // Anything unrecognised reads as the default rather than being echoed back: the screen offers two choices.
        splitWinnerMetric: winnerMetric === 'revenue' ? 'revenue' : DEFAULT_WINNER_METRIC,
        unrecordedConsentAllowsSending: policy.unrecordedConsentAllowsSending,
        pauseOnOpenDeal: pauseOnOpenDeal === true || pauseOnOpenDeal === 'true',
        consentPolicyLegacyDefault: policy.legacyUpgrade,
        attributionConfig: readAttributionConfig(attributionConfig ?? DEFAULT_ATTRIBUTION_CONFIG),
        salesReplyAutoPauseConfig: readSalesReplyPauseConfig(salesReplyAutoPauseConfig ?? DEFAULT_SALES_REPLY_PAUSE_CONFIG),
        serviceGuardConfig: {
            enabled: true,
            onOpenReturn: true,
            onOpenWarranty: true,
            behavior: 'hold',
            holdDays: 14,
            ...((await service.getValue<Record<string, unknown>>(MODULE_ID, 'serviceGuardConfig', { scope })) ?? {}),
        },
        enterpriseReview: (await service.getValue<unknown>(MODULE_ID, 'enterpriseReview', { defaultValue: false, scope })) === true,
        requireDifferentReviewer: (await service.getValue<unknown>(MODULE_ID, 'requireDifferentReviewer', { defaultValue: false, scope })) === true,
        approvalsWorkflowBridge: (await service.getValue<unknown>(MODULE_ID, 'approvalsWorkflowBridge', { defaultValue: false, scope })) === true,
    });
}
export async function PUT(req: Request) {
    const resolved = await resolve(req);
    if ('error' in resolved)
        return resolved.error;
    const { service, scope } = resolved;
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return NextResponse.json({
            error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
            code: 'marketing_automation.validation.invalidPayload',
        }, { status: 400 });
    }
    if (parsed.data.productUrlTemplate !== undefined) {
        await service.setValue(MODULE_ID, PRODUCT_URL_TEMPLATE_CONFIG, parsed.data.productUrlTemplate, scope);
    }
    if (parsed.data.brandVoice !== undefined) {
        await service.setValue(MODULE_ID, BRAND_VOICE_CONFIG, parsed.data.brandVoice, scope);
    }
    if (parsed.data.referralUrlTemplate !== undefined) {
        await service.setValue(MODULE_ID, REFERRAL_URL_TEMPLATE_CONFIG, parsed.data.referralUrlTemplate, scope);
    }
    if (parsed.data.leadRoutingUserIds !== undefined) {
        // De-duplicated on the way in: the same rep twice in the pool would halve everybody else's share.
        await service.setValue(MODULE_ID, LEAD_ROUTING_CONFIG, [...new Set(parsed.data.leadRoutingUserIds)], scope);
    }
    if (parsed.data.autoApplySplitWinner !== undefined) {
        await service.setValue(MODULE_ID, AUTO_APPLY_CONFIG_NAME, parsed.data.autoApplySplitWinner, scope);
    }
    if (parsed.data.autoApplySplitWinnerMargin !== undefined) {
        await service.setValue(MODULE_ID, AUTO_APPLY_MARGIN_CONFIG_NAME, parsed.data.autoApplySplitWinnerMargin, scope);
    }
    if (parsed.data.splitWinnerMetric !== undefined) {
        await service.setValue(MODULE_ID, WINNER_METRIC_CONFIG_NAME, parsed.data.splitWinnerMetric, scope);
    }
    if (parsed.data.valueHorizonYears !== undefined) {
        await service.setValue(MODULE_ID, VALUE_HORIZON_CONFIG_NAME, parsed.data.valueHorizonYears, scope);
    }
    if (parsed.data.pauseOnOpenDeal !== undefined) {
        await service.setValue(MODULE_ID, PAUSE_ON_OPEN_DEAL_CONFIG, parsed.data.pauseOnOpenDeal, scope);
    }
    if (parsed.data.attributionConfig !== undefined) {
        await service.setValue(MODULE_ID, ATTRIBUTION_CONFIG_KEY, readAttributionConfig(parsed.data.attributionConfig), scope);
    }
    if (parsed.data.salesReplyAutoPauseConfig !== undefined) {
        await service.setValue(MODULE_ID, SALES_REPLY_PAUSE_CONFIG_KEY, readSalesReplyPauseConfig(parsed.data.salesReplyAutoPauseConfig), scope);
    }
    if (parsed.data.serviceGuardConfig !== undefined) {
        await service.setValue(MODULE_ID, 'serviceGuardConfig', parsed.data.serviceGuardConfig, scope);
    }
    if (parsed.data.enterpriseReview !== undefined) {
        await service.setValue(MODULE_ID, 'enterpriseReview', parsed.data.enterpriseReview, scope);
    }
    if (parsed.data.requireDifferentReviewer !== undefined) {
        await service.setValue(MODULE_ID, 'requireDifferentReviewer', parsed.data.requireDifferentReviewer, scope);
    }
    if (parsed.data.approvalsWorkflowBridge !== undefined) {
        await service.setValue(MODULE_ID, 'approvalsWorkflowBridge', parsed.data.approvalsWorkflowBridge, scope);
    }
    if (parsed.data.unrecordedConsentAllowsSending !== undefined) {
        await service.setValue(MODULE_ID, UNRECORDED_CONSENT_CONFIG, parsed.data.unrecordedConsentAllowsSending, scope);
        await service.setValue(MODULE_ID, CONSENT_POLICY_VERSION_CONFIG, CONSENT_POLICY_VERSION, scope);
        // Saving the answer retires the upgrade banner. The operator has now chosen.
        await service.setValue(MODULE_ID, CONSENT_POLICY_LEGACY_CONFIG, false, scope);
    }
    if (parsed.data.loyaltyTiers !== undefined) {
        // Stored normalised: the ladder is read on every profile and every tier comparison, and sorting it
        // once here is cheaper than sorting it on every read — and it makes the stored value inspectable.
        await service.setValue(MODULE_ID, TIER_CONFIG_NAME, normalizeTierThresholds(parsed.data.loyaltyTiers), scope);
    }
    return GET(req);
}
export const openApi = {
    GET: {
        summary: 'Read the module settings for the current tenant',
        tags: ['Marketing Automation'],
        responses: { 200: { description: 'Product URL template, brand voice and loyalty ladder' } },
    },
    PUT: {
        summary: 'Update the module settings',
        description: 'Both values were honoured by the engine before this endpoint existed and could not be changed from anywhere.',
        tags: ['Marketing Automation'],
        responses: { 200: { description: 'The stored settings' }, 400: { description: 'Invalid payload' } },
    },
};
