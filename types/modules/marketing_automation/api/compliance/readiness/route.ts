import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { loadComplianceReadiness } from "../../../lib/compliance-readiness.js";
import { resolveStaffScope, v012OpenApi } from "../../v012-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.compliance.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    try {
        return NextResponse.json(await loadComplianceReadiness(resolved.em, resolved.container, resolved.scope));
    }
    catch {
        return NextResponse.json({
            checkedAt: new Date().toISOString(),
            score: { ready: false, passed: 0, total: 5, badge: 'attention' },
            gates: [],
            enterprise: { privacy: false, dataExit: false, sso: false },
        });
    }
}
export const openApi: OpenApiRouteDoc = v012OpenApi({
    summary: 'Read enterprise compliance readiness',
    methods: { GET: {
            summary: 'Read enterprise compliance readiness',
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
