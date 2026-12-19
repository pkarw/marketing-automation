import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { invoiceGuardStatus } from "../../../lib/invoice-guard.js";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.settings.manage'] },
};
const bodySchema = z.object({
    enabled: z.boolean().optional(),
    graceDays: z.number().int().min(0).max(90).optional(),
    minAmount: z.number().min(0).optional(),
    entityScope: z.enum(['company_and_contacts', 'person_only']).optional(),
    action: z.enum(['pause_until_paid', 'skip_step', 'exit_journey']).optional(),
    allowQuoteFollowup: z.boolean().optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
});
async function scopeOf(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return { error: organizationScopeRequiredResponse() };
    return { auth, scope: { tenantId: auth.tenantId, organizationId } };
}
export async function GET(req: Request) {
    const scoped = await scopeOf(req);
    if ('error' in scoped)
        return scoped.error;
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    return NextResponse.json(await invoiceGuardStatus(em, scoped.scope));
}
export async function PUT(req: Request) {
    const scoped = await scopeOf(req);
    if ('error' in scoped)
        return scoped.error;
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth: scoped.auth,
        commandId: 'marketing_automation.invoice_guard.upsert',
        input: parsed.data,
        resourceKind: 'marketing_automation.invoice_guard',
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read guards/invoice",
    methods: {
        GET: {
            summary: "Read guards/invoice",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PUT: {
            summary: "Replace guards/invoice",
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
