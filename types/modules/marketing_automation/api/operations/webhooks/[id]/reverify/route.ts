import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../../../command-route.js";
import { v011OpenApi } from "../../../../v011-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.operations.replay'] },
};
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const id = new URL(req.url).pathname.split('/').filter(Boolean).at(-2) ?? '';
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        id: string;
        hmacStatus: string;
    }>({
        req,
        container,
        auth,
        commandId: 'marketing_automation.operations.webhook_reverify',
        input: { id },
        resourceKind: 'marketing_automation.esp_webhook_log',
        resourceId: id,
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = v011OpenApi({
    summary: 'Re-verify an ESP webhook',
    methods: {
        POST: {
            summary: 'Re-verify an ESP webhook',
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
});
