import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../../../../command-route.js";
import { v011OpenApi } from "../../../../../v011-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.templates.rollback'] },
};
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    const templateId = parts[parts.indexOf('templates') + 1] ?? '';
    const versionId = parts[parts.indexOf('revisions') + 1] ?? '';
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        id: string;
        versionNumber: number;
    }>({
        req,
        container,
        auth,
        commandId: 'marketing_automation.templates.rollback',
        input: { ...body, templateId, versionId },
        resourceKind: 'marketing_automation.template_revision',
        resourceId: templateId,
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = v011OpenApi({
    summary: 'Restore a template revision as a new version',
    methods: {
        POST: {
            summary: 'Restore a template revision as a new version',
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
