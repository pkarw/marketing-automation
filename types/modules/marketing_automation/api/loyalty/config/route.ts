import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { loadLoyaltyBundle } from "../../../lib/loyalty.js";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.loyalty.view'] },
    PATCH: { requireAuth: true, requireFeatures: ['marketing_automation.loyalty.manage'] },
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const bundle = await loadLoyaltyBundle(em, { tenantId: auth.tenantId, organizationId });
    return NextResponse.json({
        config: {
            id: bundle.config.id,
            status: bundle.config.status,
            currencyNames: bundle.config.currencyNames,
            earnRules: bundle.config.earnRules,
            expiryMonths: bundle.config.expiryMonths ?? null,
            gracePeriodDays: bundle.config.gracePeriodDays,
            protectManualTiers: bundle.config.protectManualTiers,
            qualification: bundle.config.qualification,
            referralConfig: bundle.config.referralConfig,
        },
        tiers: bundle.tiers,
        rewards: bundle.rewards,
    });
}
const patchSchema = z.object({
    status: z.enum(['draft', 'active', 'paused']).optional(),
    currencyNames: z.record(z.string(), z.string()).optional(),
    earnRules: z.array(z.record(z.string(), z.unknown())).optional(),
    expiryMonths: z.number().int().nullable().optional(),
    gracePeriodDays: z.number().int().min(0).max(365).optional(),
    protectManualTiers: z.boolean().optional(),
    qualification: z.enum(['spend', 'points']).optional(),
    referralConfig: z.record(z.string(), z.unknown()).optional(),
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
        status: string;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.loyalty.update_config',
        input: parsed.data,
        resourceKind: 'marketing_automation.loyalty_config',
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read loyalty/config",
    methods: {
        GET: {
            summary: "Read loyalty/config",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PATCH: {
            summary: "Update loyalty/config",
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
