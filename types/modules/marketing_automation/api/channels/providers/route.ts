import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
import { requireMarketingScope, salesChannelFrom } from "../../../lib/integrations/scope.js";
import { listChannelProviders } from "../../../lib/integrations/providers.js";
import { isChannelProvider } from "../../../lib/integrations/catalog.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
    PATCH: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const saveSchema = z.object({
    providerKey: z.string(),
    senderConfig: z.record(z.string(), z.unknown()).optional(),
    apiKey: z.string().min(1).max(500).optional(),
    webhookSecret: z.string().min(1).max(500).optional(),
    smtpPassword: z.string().min(1).max(500).optional(),
    isDefault: z.boolean().optional(),
    status: z.enum(['disconnected', 'connected', 'error']).optional(),
    action: z.enum(['connect', 'disconnect', 'save']).optional(),
});
export async function GET(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const providers = await listChannelProviders(em, ctx.scope, salesChannelFrom(req));
    return NextResponse.json({ providers });
}
async function mutate(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = saveSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || !isChannelProvider(parsed.data.providerKey)) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth,
        commandId: 'marketing_automation.integrations.save_provider',
        input: { ...parsed.data, salesChannelId: salesChannelFrom(req) },
        resourceKind: 'marketing_automation.channel_provider',
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export async function POST(req: Request) {
    return mutate(req);
}
export async function PATCH(req: Request) {
    return mutate(req);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: 'List or update email and SMS channel providers',
    methods: {
        GET: {
            summary: 'List channel providers',
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: 'Connect, save or disconnect a channel provider',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: saveSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 409, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PATCH: {
            summary: 'Update a channel provider',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: saveSchema },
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
