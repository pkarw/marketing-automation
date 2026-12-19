import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
import { salesChannelFrom } from "../../../lib/integrations/scope.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const bodySchema = z.object({ bridge: z.enum(['ga4', 'posthog']) });
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth,
        commandId: 'marketing_automation.integrations.test_analytics',
        input: { ...parsed.data, salesChannelId: salesChannelFrom(req) },
        resourceKind: 'marketing_automation.analytics_utm',
        operation: 'custom',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: 'Test a GA4 or PostHog analytics bridge',
    methods: {
        POST: {
            summary: 'Send one analytics bridge test event',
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
