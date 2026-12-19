import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { buildRequestCommandContext, readPathUuid } from "../../shared.js";
import { commandJsonResponse } from "../../command-route.js";
const routeMetadata = {
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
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
        const { result, logEntry } = await commandBus.execute('marketing_automation.broadcasts.update', {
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
    summary: "Replace broadcasts/id",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        PUT: {
            summary: "Replace broadcasts/id",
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
