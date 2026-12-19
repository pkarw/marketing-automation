import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.ads.manage'] },
};
const bodySchema = z.object({
    platform: z.enum(['meta', 'google', 'linkedin', 'webhook']),
    action: z.enum(['connect', 'disconnect', 'refresh']),
    accountLabel: z.string().max(120).optional(),
    webhookUrl: z.string().url().refine((value) => value.startsWith('https://'), { message: 'https required' }).optional(),
    webhookSecret: z.string().min(1).max(200).optional(),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    if (parsed.data.platform === 'webhook' && parsed.data.action === 'connect') {
        if (!parsed.data.webhookUrl?.startsWith('https://') || !parsed.data.webhookSecret) {
            return NextResponse.json({ error: 'Webhook URL must use https:// and a secret is required', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
        }
    }
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        platform: string;
        status: string;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.ad_sync.upsert_connection',
        input: parsed.data,
        resourceKind: 'marketing_automation.ad_sync_connection',
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run ad-sync/connections",
    methods: {
        POST: {
            summary: "Create or run ad-sync/connections",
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
