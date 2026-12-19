import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { MarketingEmailTemplate } from "../../../data/entities.js";
import { buildRequestCommandContext, readPathUuid } from "../../shared.js";
import { commandJsonResponse } from "../../command-route.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req, 1);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const row = await findOneWithDecryption(em, MarketingEmailTemplate, { id, tenantId: auth.tenantId, organizationId, deletedAt: null }, undefined, { tenantId: auth.tenantId, organizationId: organizationId });
    if (!row)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({
        id: row.id,
        name: row.name,
        key: row.key ?? null,
        document: row.document,
        origin: row.origin ?? null,
        reviewedAt: row.reviewedAt?.toISOString() ?? null,
        updatedAt: row.updatedAt.toISOString(),
    });
}
export async function PUT(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req, 1);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const body = await req.json().catch(() => null);
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { result, logEntry } = await commandBus.execute('marketing_automation.email_templates.update', {
            input: { ...(body ?? {}), id },
            ctx: buildRequestCommandContext(container, auth, req),
        });
        return commandJsonResponse(result, 200, logEntry);
    }
    catch (error) {
        if (error instanceof CrudHttpError)
            return NextResponse.json(error.body, { status: error.status });
        throw error;
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read email-templates/id",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read email-templates/id",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PUT: {
            summary: "Replace email-templates/id",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
