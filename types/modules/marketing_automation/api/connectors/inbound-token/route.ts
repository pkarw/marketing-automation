import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const bodySchema = z.object({
    connectorType: z.enum(['n8n', 'make', 'zapier']),
    action: z.enum(['generate', 'revoke']).default('generate'),
});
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
        commandId: 'marketing_automation.integrations.inbound_token',
        input: parsed.data,
        resourceKind: 'marketing_automation.ecosystem_connector',
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    const origin = new URL(req.url).origin;
    const result = executed.result.inboundConfigured === false
        ? executed.result
        : { ...executed.result, url: `${origin}/api/marketing_automation/connectors/inbound` };
    return commandJsonResponse(result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: 'Generate or revoke a signed inbound connector token',
    methods: {
        POST: {
            summary: 'Rotate or revoke the inbound endpoint secret',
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
