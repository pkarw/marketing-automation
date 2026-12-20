import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../../command-route.js";
import { listJourneyVersions } from "../../../../lib/journey-versions.js";
import { resolveStaffScope, v012OpenApi } from "../../../v012-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.journeys.versioning'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.journeys.versioning'] },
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
    try {
        return NextResponse.json({ items: await listJourneyVersions(resolved.em, resolved.scope, params.id) });
    }
    catch {
        return NextResponse.json({ items: [] });
    }
}
export async function POST(req: Request, ctx: {
    params: Promise<{
        id: string;
    }> | {
        id: string;
    };
}) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const container = await createRequestContainer();
    const params = await Promise.resolve(ctx.params);
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth,
        commandId: 'marketing_automation.journeys.snapshot_version',
        input: { ...body, campaignId: params.id },
        resourceKind: 'marketing_automation.journey_version',
        resourceId: params.id,
        operation: 'create',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = v012OpenApi({
    summary: 'List or snapshot journey versions',
    methods: {
        GET: {
            summary: 'List journey versions',
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: 'Snapshot a journey version',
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
});
