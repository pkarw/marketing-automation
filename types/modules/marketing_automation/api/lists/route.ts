import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingStaticList } from "../../data/entities.js";
import { buildRequestCommandContext, commandErrorResponse } from "../shared.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse } from "../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const rows = await findWithDecryption(em, MarketingStaticList, { tenantId: auth.tenantId, organizationId, deletedAt: null }, { orderBy: { updatedAt: 'DESC' } }, { tenantId: auth.tenantId, organizationId: organizationId });
    return NextResponse.json({
        items: rows.map((row) => ({
            id: row.id,
            name: row.name,
            description: row.description ?? null,
            source: row.source,
            memberCount: row.memberCount,
            updatedAt: row.updatedAt.toISOString(),
        })),
    });
}
const body = z.object({ name: z.string().min(1), description: z.string().optional() });
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { result, logEntry } = await commandBus.execute<typeof parsed.data, {
            id: string;
        }>('marketing_automation.lists.create', { input: parsed.data, ctx: buildRequestCommandContext(container, auth, req) });
        return commandJsonResponse({ id: result.id }, 201, logEntry);
    }
    catch (error) {
        return commandErrorResponse(error);
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read lists",
    methods: {
        GET: {
            summary: "Read lists",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: "Create or run lists",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: body },
            responses: [{ status: 201, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
