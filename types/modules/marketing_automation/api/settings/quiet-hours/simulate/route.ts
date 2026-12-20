import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { simulateQuietHours } from "../../../../lib/engine/quiet-hours-simulate.js";
import { resolveStaffScope, v011OpenApi } from "../../../v011-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.settings.manage'] },
};
export async function POST(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const at = typeof body.at === 'string' ? new Date(body.at) : new Date();
    const startHour = typeof body.startHour === 'number' ? body.startHour : 22;
    const endHour = typeof body.endHour === 'number' ? body.endHour : 8;
    const rows = simulateQuietHours({
        at: Number.isNaN(at.getTime()) ? new Date() : at,
        window: { startHour, endHour },
        contactTimeZone: typeof body.contactTimeZone === 'string' ? body.contactTimeZone : null,
        brandTimeZone: typeof body.brandTimeZone === 'string' ? body.brandTimeZone : null,
        organizationTimeZone: typeof body.organizationTimeZone === 'string' ? body.organizationTimeZone : null,
    });
    return NextResponse.json({ rows });
}
export const openApi: OpenApiRouteDoc = v011OpenApi({
    summary: 'Simulate quiet hours and DST',
    methods: {
        POST: {
            summary: 'Simulate quiet hours and DST',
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
