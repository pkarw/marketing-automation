import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { diffTemplateRevisions } from "../../../../../lib/template-revisions.js";
import { resolveStaffScope, v011OpenApi } from "../../../../v011-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const url = new URL(req.url);
    const parts = url.pathname.split('/').filter(Boolean);
    const id = parts[parts.indexOf('templates') + 1] ?? '';
    const left = url.searchParams.get('left') ?? '';
    const right = url.searchParams.get('right') ?? '';
    const diff = await diffTemplateRevisions(resolved.em, resolved.scope, id, left, right);
    if (!diff)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(diff);
}
export const openApi: OpenApiRouteDoc = v011OpenApi({
    summary: 'Diff two template revisions',
    methods: {
        GET: {
            summary: 'Diff two template revisions',
            tags: ['Marketing Automation'],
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
