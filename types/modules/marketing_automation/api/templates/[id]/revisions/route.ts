import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { listTemplateRevisions } from "../../../../lib/template-revisions.js";
import { resolveStaffScope, v011OpenApi } from "../../../v011-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    const id = parts[parts.indexOf('templates') + 1] ?? '';
    const kind = new URL(req.url).searchParams.get('kind') === 'form' ? 'form' : 'email';
    const items = await listTemplateRevisions(resolved.em, resolved.scope, id, kind);
    return NextResponse.json({ items });
}
export const openApi: OpenApiRouteDoc = v011OpenApi({
    summary: 'List template revisions',
    methods: {
        GET: {
            summary: 'List template revisions',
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
