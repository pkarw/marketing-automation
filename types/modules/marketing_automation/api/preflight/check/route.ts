import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingCampaign, MarketingForm } from "../../../data/entities.js";
import { buildCampaignPreflight } from "../../../lib/approvals.js";
import { runPreflightGuardrails } from "../../../lib/engine/preflight.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export const metadata = routeMetadata;
const bodySchema = z.object({
    resourceType: z.enum(['campaign', 'form']),
    resourceId: z.string().uuid(),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    if (parsed.data.resourceType === 'campaign') {
        const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: parsed.data.resourceId, ...scope, deletedAt: null }, undefined, scope);
        if (!campaign)
            return NextResponse.json({ error: 'Not found' }, { status: 404 });
        return NextResponse.json(await buildCampaignPreflight(em, scope, campaign, new Date()));
    }
    const form = await findOneWithDecryption(em, MarketingForm, { id: parsed.data.resourceId, ...scope }, undefined, scope);
    if (!form)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(runPreflightGuardrails({
        promotional: false,
        hasUnsubscribeLink: true,
        hasSender: true,
        unresolvedVariables: [],
        emptyCtaLinks: 0,
        missingAltImages: 0,
        brandContrastRatio: 7,
        missingPreheader: false,
        formRequiresConsent: true,
        formHasConsentField: Boolean(form.consentText),
        stockZeroWithoutHide: false,
        stockLow: false,
        audienceSize: 0,
        activeDealGuardOff: false,
        serviceGuardOff: false,
        activeHoldoutPercent: null,
        defaultLocalePresent: true,
        missingLocaleShare: 0,
        senderBrandMismatch: false,
    }));
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run preflight/check",
    methods: {
        POST: {
            summary: "Create or run preflight/check",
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
