import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { idempotencyStats, listIdempotencyBlocks } from "../../../lib/idempotency.js";
import { resolveStaffScope, v011OpenApi } from "../../v011-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.operations.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const url = new URL(req.url);
    const [stats, items] = await Promise.all([
        idempotencyStats(resolved.em, resolved.scope),
        listIdempotencyBlocks(resolved.em, resolved.scope, { query: url.searchParams.get('q') ?? undefined }),
    ]);
    return NextResponse.json({ stats, items });
}
export const openApi: OpenApiRouteDoc = v011OpenApi({
    summary: 'Read idempotency protection stats',
    methods: {
        GET: {
            summary: 'Read idempotency protection stats',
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
