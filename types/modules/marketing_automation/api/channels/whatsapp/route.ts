import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { loadWhatsappConsole } from "../../../lib/omnichannel.js";
import { resolveStaffScope, v100OpenApi } from "../../v100-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    try {
        return NextResponse.json(await loadWhatsappConsole(resolved.em, resolved.scope, new URL(req.url).searchParams.get('salesChannelId')));
    }
    catch {
        return NextResponse.json({ configured: false, templates: [] });
    }
}
export const openApi: OpenApiRouteDoc = v100OpenApi({
    summary: 'Read WhatsApp channel status',
    methods: { GET: {
            summary: 'Read WhatsApp channel status',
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
