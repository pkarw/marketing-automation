import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { listEspWebhookLogs } from "../../../lib/esp-webhook-log.js";
import { resolveStaffScope, v011OpenApi } from "../../v011-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.operations.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const url = new URL(req.url);
    const result = await listEspWebhookLogs(resolved.em, resolved.scope, {
        provider: url.searchParams.get('provider') ?? undefined,
        hmacStatus: url.searchParams.get('hmacStatus') ?? undefined,
        eventType: url.searchParams.get('eventType') ?? undefined,
    });
    return NextResponse.json(result);
}
export const openApi: OpenApiRouteDoc = v011OpenApi({
    summary: 'List ESP webhook diagnostics',
    methods: {
        GET: {
            summary: 'List ESP webhook diagnostics',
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
