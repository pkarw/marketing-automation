import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../../command-route.js";
import { v012OpenApi } from "../../../v012-route.js";
export const metadata = {
    PATCH: { requireAuth: true, requireFeatures: ['marketing_automation.deliverability.pools.manage'] },
};
export async function PATCH(req: Request, ctx: {
    params: Promise<{
        id: string;
    }> | {
        id: string;
    };
}) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const container = await createRequestContainer();
    const params = await Promise.resolve(ctx.params);
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const executed = await executeMarketingCommand<{
        id: string;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.deliverability.upsert_pool',
        input: { ...body, id: params.id },
        resourceKind: 'marketing_automation.sender_pool',
        resourceId: params.id,
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = v012OpenApi({
    summary: 'Update a sender pool',
    methods: { PATCH: {
            summary: 'Update a sender pool',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        } },
});
