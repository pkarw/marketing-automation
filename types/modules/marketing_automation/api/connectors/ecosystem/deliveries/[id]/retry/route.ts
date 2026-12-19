import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../../../../command-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
function readId(req: Request): string {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 2] ?? '';
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readId(req);
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth,
        commandId: 'marketing_automation.integrations.retry_delivery',
        input: { id },
        resourceKind: 'marketing_automation.ecosystem_delivery',
        resourceId: id,
        operation: 'custom',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: 'Retry a failed ecosystem delivery',
    pathParams: z.object({ id: z.string().uuid() }),
    methods: {
        POST: {
            summary: 'Retry one delivery log entry',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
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
