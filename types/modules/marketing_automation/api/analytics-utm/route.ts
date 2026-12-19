import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../command-route.js";
import { requireMarketingScope, salesChannelFrom } from "../../lib/integrations/scope.js";
import { loadAnalyticsConfig } from "../../lib/integrations/analytics.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.view'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const putSchema = z.object({
    utmEnabled: z.boolean().optional(),
    preserveManualUtm: z.boolean().optional(),
    channels: z.record(z.string(), z.boolean()).optional(),
    template: z.object({
        source: z.string().max(80),
        medium: z.string().max(80),
        campaign: z.string().max(120),
        content: z.string().max(80).optional(),
        term: z.string().max(80).optional(),
    }).optional(),
    ga4Enabled: z.boolean().optional(),
    ga4MeasurementId: z.string().max(40).optional(),
    ga4ApiSecret: z.string().max(200).optional(),
    posthogEnabled: z.boolean().optional(),
    posthogApiKey: z.string().max(200).optional(),
    posthogRegion: z.enum(['eu', 'us', 'self']).optional(),
    posthogHost: z.string().max(300).optional(),
    events: z.record(z.string(), z.boolean()).optional(),
    disconnect: z.enum(['ga4', 'posthog']).optional(),
});
export async function GET(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    return NextResponse.json(await loadAnalyticsConfig(em, ctx.scope, salesChannelFrom(req)));
}
export async function PUT(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = putSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth,
        commandId: 'marketing_automation.integrations.save_analytics',
        input: { ...parsed.data, salesChannelId: salesChannelFrom(req) },
        resourceKind: 'marketing_automation.analytics_utm',
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: 'Read or update Global UTM and analytics bridges',
    methods: {
        GET: {
            summary: 'Load analytics and UTM settings',
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PUT: {
            summary: 'Save UTM rules or disconnect GA4/PostHog',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: putSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 409, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
