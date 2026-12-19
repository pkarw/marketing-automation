import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { listWinbackCampaigns, loadSunsetPolicy, previewSunsetImpact } from "../../../lib/sunset.js";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.settings.manage'] },
};
const bodySchema = z.object({
    enabled: z.boolean().optional(),
    inactiveDays: z.number().int().min(30).max(365).optional(),
    minCampaigns: z.number().int().min(1).max(50).optional(),
    ignoreAppleMpp: z.boolean().optional(),
    excludeRecentBuyersDays: z.number().int().min(0).max(730).optional(),
    excludeVip: z.boolean().optional(),
    excludeOpenDeal: z.boolean().optional(),
    winbackCampaignId: z.string().uuid().nullable().optional(),
    winbackDays: z.number().int().min(1).max(90).optional(),
    afterWinback: z.enum(['suppress', 'keep']).optional(),
});
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const policy = await loadSunsetPolicy(em, scope);
    const preview = await previewSunsetImpact(em, scope, new Date());
    return NextResponse.json({
        policy: {
            enabled: policy.enabled,
            inactiveDays: policy.inactiveDays,
            minCampaigns: policy.minCampaigns,
            ignoreAppleMpp: policy.ignoreAppleMpp,
            excludeRecentBuyersDays: policy.excludeRecentBuyersDays,
            excludeVip: policy.excludeVip,
            excludeOpenDeal: policy.excludeOpenDeal,
            winbackCampaignId: policy.winbackCampaignId ?? null,
            winbackDays: policy.winbackDays,
            afterWinback: policy.afterWinback,
        },
        preview,
        campaigns: await listWinbackCampaigns(em, scope),
    });
}
export async function PUT(req: Request) {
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
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        id: string;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.deliverability.update_sunset',
        input: parsed.data,
        resourceKind: 'marketing_automation.sunset_policy',
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    const response = await GET(req);
    return commandJsonResponse(await response.json(), response.status, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read deliverability/sunset",
    methods: {
        GET: {
            summary: "Read deliverability/sunset",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PUT: {
            summary: "Replace deliverability/sunset",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
