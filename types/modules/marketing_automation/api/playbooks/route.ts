import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { loadPlaybookGallery } from "../../lib/playbooks.js";
import { resolveStaffScope, v100OpenApi } from "../v100-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.playbooks.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    try {
        return NextResponse.json(await loadPlaybookGallery(resolved.em, resolved.scope, Object.fromEntries(new URL(req.url).searchParams) as never));
    }
    catch {
        return NextResponse.json({ items: [], installs: [] });
    }
}
export const openApi: OpenApiRouteDoc = v100OpenApi({
    summary: 'List playbooks',
    methods: { GET: {
            summary: 'List playbooks',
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
