import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { runPersonaSimulator } from "../../../../../lib/journey-versions.js";
import { resolveStaffScope, v012OpenApi } from "../../../../v012-route.js";
import type { SyntheticPersonaId } from "../../../../../lib/engine/journey-ops.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.journeys.versioning'] },
};
export async function POST(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const body = await req.json().catch(() => ({})) as {
        ids?: SyntheticPersonaId[];
    };
    return NextResponse.json({ items: runPersonaSimulator(body.ids) });
}
export const openApi: OpenApiRouteDoc = v012OpenApi({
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
