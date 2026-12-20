import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { loadWebPushConsole } from "../../../lib/omnichannel.js";
import { resolveStaffScope, v100OpenApi } from "../../v100-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    try {
        return NextResponse.json(await loadWebPushConsole(resolved.em, resolved.scope, new URL(req.url).searchParams.get('salesChannelId')));
    }
    catch {
        return NextResponse.json({ configured: false, kpis: { active: 0, optInRate: 0, deliverability7d: 0, pruned410: 0, byBrowser: {} } });
    }
}
export const openApi: OpenApiRouteDoc = v100OpenApi({
    summary: 'Read Web Push status',
    methods: { GET: {
            summary: 'Read Web Push status',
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
