import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingFatiguePolicy } from "../../../data/entities.js";
import { fatigueReport, loadFatiguePolicy, toEnginePolicy } from "../../../lib/fatigue.js";
import { validateChannelCaps } from "../../../lib/engine/fatigue.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PATCH: { requireAuth: true, requireFeatures: ['marketing_automation.settings.manage'] },
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const row = await loadFatiguePolicy(em, scope);
    const report = await fatigueReport(em, scope, new Date());
    return NextResponse.json({ policy: row ? { ...toEnginePolicy(row), scope: row.scope, respectQuietHours: row.respectQuietHours, salesChannelId: row.salesChannelId ?? null } : toEnginePolicy(null), report });
}
const patchSchema = z.object({
    enabled: z.boolean().optional(),
    scope: z.enum(['tenant', 'sales_channel']).optional(),
    max24h: z.number().int().min(0).max(50).optional(),
    max7d: z.number().int().min(0).max(100).optional(),
    max30d: z.number().int().min(0).max(300).nullable().optional(),
    channelCaps: z.record(z.string(), z.number().int().min(0)).optional(),
    allowHighPriorityOverflow: z.boolean().optional(),
    onLimit: z.enum(['defer_until_slot', 'skip']).optional(),
    maxDeferHours: z.number().int().min(1).max(168).optional(),
    respectQuietHours: z.boolean().optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
});
export async function PATCH(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        id: string;
        enabled: boolean;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.fatigue_policy.upsert',
        input: parsed.data,
        resourceKind: 'marketing_automation.fatigue_policy',
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read settings/fatigue-policy",
    methods: {
        GET: {
            summary: "Read settings/fatigue-policy",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PATCH: {
            summary: "Update settings/fatigue-policy",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: patchSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
