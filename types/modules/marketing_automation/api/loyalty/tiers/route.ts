import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingLoyaltyTier } from "../../../data/entities.js";
import { loadOrCreateLoyaltyConfig } from "../../../lib/loyalty.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.loyalty.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.loyalty.manage'] },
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
    const config = await loadOrCreateLoyaltyConfig(em, scope);
    const tiers = await findWithDecryption(em, MarketingLoyaltyTier, { ...scope, configId: config.id }, { orderBy: { sortOrder: 'ASC' } }, scope);
    return NextResponse.json({ tiers });
}
const bodySchema = z.object({
    key: z.string().trim().min(1).max(40),
    name: z.string().trim().min(1).max(80),
    threshold: z.number().min(0),
    pointsMultiplier: z.number().min(0.1).max(10).optional(),
    customerGroupId: z.string().uuid().nullable().optional(),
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
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        id: string;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.loyalty.create_tier',
        input: parsed.data,
        resourceKind: 'marketing_automation.loyalty_tier',
        operation: 'create',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 201, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read loyalty/tiers",
    methods: {
        GET: {
            summary: "Read loyalty/tiers",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: "Create or run loyalty/tiers",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 201, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
