import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { loadMigrationRun } from "../../../lib/migration-studio.js";
import { resolveStaffScope, v012OpenApi } from "../../v012-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.migrations.view'] },
};
export async function GET(req: Request, ctx: {
    params: Promise<{
        id: string;
    }> | {
        id: string;
    };
}) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const params = await Promise.resolve(ctx.params);
    const run = await loadMigrationRun(resolved.em, resolved.scope, params.id);
    if (!run)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({
        id: run.id,
        provider: run.provider,
        status: run.status,
        progress: run.progressJson,
        summary: run.summaryJson,
        createdAt: run.createdAt.toISOString(),
        completedAt: run.completedAt?.toISOString() ?? null,
    });
}
export const openApi: OpenApiRouteDoc = v012OpenApi({
    summary: 'Read a migration run',
    methods: { GET: {
            summary: 'Read a migration run',
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        } },
});
