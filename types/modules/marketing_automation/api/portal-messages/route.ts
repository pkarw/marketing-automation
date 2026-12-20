import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { listPortalMessagesAdmin } from "../../lib/omnichannel.js";
import { resolveStaffScope, v100OpenApi } from "../v100-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    try {
        return NextResponse.json(await listPortalMessagesAdmin(resolved.em, resolved.scope));
    }
    catch {
        return NextResponse.json({ items: [] });
    }
}
export const openApi: OpenApiRouteDoc = v100OpenApi({
    summary: 'List in-app portal messages',
    methods: { GET: {
            summary: 'List in-app portal messages',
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
