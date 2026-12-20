import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../../openapi.js";
import { NextResponse } from "next/server";
import { runPersonaSimulator } from "../../../../../lib/journey-versions.js";
import { resolveStaffScope, v012OpenApi } from "../../../../v012-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.journeys.versioning'] },
};
export async function POST(req) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const body = await req.json().catch(() => ({}));
    return NextResponse.json({ items: runPersonaSimulator(body.ids) });
}
export const openApi = v012OpenApi({
    summary: 'Simulate synthetic journey personas',
    methods: { POST: {
            summary: 'Simulate synthetic journey personas',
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
