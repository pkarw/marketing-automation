import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { loadHealthReport } from "../../lib/health.js";
import { resolveStaffScope, v011OpenApi } from "../v011-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.operations.view'] },
};
export async function GET(req) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const fresh = new URL(req.url).searchParams.get('fresh') === '1';
    const report = await loadHealthReport(resolved.em, resolved.container, resolved.scope, { fresh });
    return NextResponse.json(report);
}
export const openApi = v011OpenApi({
    summary: 'Read production readiness health',
    methods: {
        GET: {
            summary: 'Read production readiness health',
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
