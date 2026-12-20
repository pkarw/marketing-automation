import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { loadRevenueWaterfall } from "../../../lib/revenue-waterfall.js";
import { resolveStaffScope, v011OpenApi } from "../../v011-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.analytics.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const report = await loadRevenueWaterfall(resolved.em, resolved.container, resolved.scope);
    return NextResponse.json(report);
}
export const openApi: OpenApiRouteDoc = v011OpenApi({
    summary: 'Read true net paid revenue waterfall',
    methods: {
        GET: {
            summary: 'Read true net paid revenue waterfall',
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
