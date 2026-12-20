import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { dryRunWebhook } from "../../../../lib/developers.js";
import { resolveStaffScope, v100OpenApi } from "../../../v100-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.developers.view'] },
};
export async function POST(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const body = await req.json().catch(() => ({})) as {
        eventId?: string;
        presetId?: string;
    };
    try {
        return NextResponse.json(await dryRunWebhook(resolved.em, resolved.scope, body.eventId ?? 'campaign.sent', body.presetId));
    }
    catch {
        return NextResponse.json({ payload: {}, verified: false });
    }
}
export const openApi: OpenApiRouteDoc = v100OpenApi({
    summary: 'Dry-run a webhook HMAC locally',
    methods: { POST: {
            summary: 'Dry-run a webhook HMAC locally',
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        } },
});
