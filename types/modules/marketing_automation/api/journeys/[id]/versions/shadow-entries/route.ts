import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { listShadowEntries } from "../../../../../lib/journey-versions.js";
import { resolveStaffScope, v012OpenApi } from "../../../../v012-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.journeys.versioning'] },
};
export async function GET(req: Request, ctx: {
    params: Promise<{
        id: string;
    }> | {
        id: string;
    };
}) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const params = await Promise.resolve(ctx.params);
    const features = (resolved.auth as {
        features?: string[];
    } | undefined)?.features ?? [];
    const canViewPii = features.includes('marketing_automation.pii.view');
    try {
        return NextResponse.json(await listShadowEntries(resolved.em, resolved.scope, params.id, canViewPii));
    }
    catch {
        return NextResponse.json({ items: [], total: 0, kpis: { wouldSend: 0, stopped: 0, renderErrors: 0 } });
    }
}
export const openApi: OpenApiRouteDoc = v012OpenApi({
    summary: 'List shadow-run decision logs',
    methods: { GET: {
            summary: 'List shadow-run decision logs',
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
