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
export const openApi = {
    PUT: { summary: 'Update a broadcast draft', tags: ['Marketing Automation'], responses: { 200: { description: 'Updated' }, 409: { description: 'The broadcast is already live' } } },
};
