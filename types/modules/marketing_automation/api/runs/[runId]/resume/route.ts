import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../../command-route.js";
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.publish'] },
};
export const metadata = routeMetadata;
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    const runId = parts[parts.length - 2] ?? '';
    if (!/^[0-9a-f-]{36}$/i.test(runId))
        return NextResponse.json({ error: 'Missing run' }, { status: 400 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        ok: true;
        runId: string;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.runs.resume',
        input: { runId },
        resourceKind: 'marketing_automation.campaign_run',
        resourceId: runId,
        operation: 'custom',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run runs/runId/resume",
    pathParams: z.object({ "runId": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Create or run runs/runId/resume",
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
