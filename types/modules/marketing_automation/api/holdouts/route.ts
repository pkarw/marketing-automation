import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingHoldoutGroup } from "../../data/entities.js";
import { clampHoldoutPercent } from "../../lib/engine/holdout.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse, executeMarketingCommand } from "../command-route.js";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.analytics.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.holdout.manage'] },
};
export const metadata = routeMetadata;
const createSchema = z.object({
    name: z.string().trim().min(1).max(120),
    scope: z.enum(['global', 'campaign']).default('global'),
    campaignId: z.string().uuid().nullable().optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
    holdoutPercent: z.number().min(5).max(20).default(10),
    startsAt: z.string().datetime().nullable().optional(),
    endsAt: z.string().datetime().nullable().optional(),
    autoEnd: z.boolean().optional(),
    activate: z.boolean().optional(),
});
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const rows = await findWithDecryption(em, MarketingHoldoutGroup, { tenantId: auth.tenantId, organizationId }, { orderBy: { createdAt: 'DESC' } }, { tenantId: auth.tenantId, organizationId: organizationId });
    return NextResponse.json({
        holdouts: rows.map((row) => ({
            id: row.id,
            name: row.name,
            scope: row.scope,
            campaignId: row.campaignId ?? null,
            salesChannelId: row.salesChannelId ?? null,
            holdoutPercent: row.holdoutPercent,
            status: row.status,
            startsAt: row.startsAt?.toISOString() ?? null,
            endsAt: row.endsAt?.toISOString() ?? null,
            autoEnd: row.autoEnd,
        })),
    });
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        id: string;
        status: string;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.holdouts.create',
        input: parsed.data,
        resourceKind: 'marketing_automation.holdout',
        operation: 'create',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 201, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read holdouts",
    methods: {
        GET: {
            summary: "Read holdouts",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: "Create or run holdouts",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: createSchema },
            responses: [{ status: 201, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
