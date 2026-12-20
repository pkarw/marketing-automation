import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../../command-route.js";
import { v012OpenApi } from "../../../v012-route.js";
import { loadMigrationRun } from "../../../../lib/migration-studio.js";
import { resolveStaffScope } from "../../../v012-route.js";
export const metadata = {
    DELETE: { requireAuth: true, requireFeatures: ['marketing_automation.migrations.execute'] },
};
export async function DELETE(req: Request, ctx: {
    params: Promise<{
        id: string;
    }> | {
        id: string;
    };
}) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const params = await Promise.resolve(ctx.params);
    const run = await loadMigrationRun(resolved.em, resolved.scope, params.id);
    if (!run)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        erased: boolean;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.migrations.erase_credentials',
        input: { id: params.id, provider: run.provider },
        resourceKind: 'marketing_automation.migration_run',
        resourceId: params.id,
        operation: 'delete',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = v012OpenApi({
    summary: 'Erase a migration API key',
    methods: { DELETE: {
            summary: 'Erase a migration API key',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        } },
});
