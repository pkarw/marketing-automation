import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
import { requireMarketingScope } from "../../../lib/integrations/scope.js";
import { listEcosystemConnectors } from "../../../lib/integrations/ecosystem.js";
import { isEcosystemConnector } from "../../../lib/integrations/catalog.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const bodySchema = z.object({
    action: z.enum(['connect', 'disconnect', 'pause', 'activate']),
    connectorType: z.string(),
    id: z.string().uuid().optional(),
    webhookUrl: z.string().url().optional(),
    botToken: z.string().max(500).optional(),
    hmacSecret: z.string().max(500).optional(),
    channelName: z.string().max(120).optional(),
    events: z.array(z.string()).max(20).optional(),
    mode: z.string().max(40).optional(),
});
export async function GET(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    return NextResponse.json(await listEcosystemConnectors(em, ctx.scope));
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || !isEcosystemConnector(parsed.data.connectorType)) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth,
        commandId: 'marketing_automation.integrations.upsert_connector',
        input: parsed.data,
        resourceKind: 'marketing_automation.ecosystem_connector',
        resourceId: parsed.data.id,
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: 'List or update ecosystem connectors',
    methods: {
        GET: {
            summary: 'List Slack, Teams, n8n, Make and Zapier connectors',
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: 'Connect, pause, activate or disconnect a connector',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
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
