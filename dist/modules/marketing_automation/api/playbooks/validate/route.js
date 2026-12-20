import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { dryRunBlueprint } from "../../../lib/playbooks.js";
import { resolveStaffScope, v100OpenApi } from "../../v100-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.playbooks.view'] },
};
export async function POST(req) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const body = await req.json().catch(() => ({}));
    return NextResponse.json(dryRunBlueprint(body.document ?? body));
}
export const openApi = v100OpenApi({
    summary: 'Validate a PII-free blueprint',
    methods: { POST: {
            summary: 'Validate a PII-free blueprint',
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
