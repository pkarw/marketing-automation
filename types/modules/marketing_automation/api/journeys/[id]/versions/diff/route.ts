import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { diffJourneyVersions } from "../../../../../lib/journey-versions.js";
import { resolveStaffScope, v012OpenApi } from "../../../../v012-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.journeys.versioning'] },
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
    const url = new URL(req.url);
    const fromId = url.searchParams.get('from') ?? '';
    const toId = url.searchParams.get('to') ?? '';
    const diff = await diffJourneyVersions(resolved.em, resolved.scope, params.id, fromId, toId);
    if (!diff)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(diff);
}
export const openApi: OpenApiRouteDoc = v012OpenApi({
    summary: 'Diff two journey versions',
    methods: { GET: {
            summary: 'Diff two journey versions',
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
