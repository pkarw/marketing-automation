import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { deadLetterKpis, listDeadLetters } from "../../../lib/dead-letter.js";
import { resolveStaffScope, v011OpenApi } from "../../v011-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.operations.view'] },
};
export async function GET(req) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    const url = new URL(req.url);
    const items = await listDeadLetters(resolved.em, resolved.scope, {
        errorCode: url.searchParams.get('errorCode') ?? undefined,
        jobType: url.searchParams.get('jobType') ?? undefined,
        provider: url.searchParams.get('provider') ?? undefined,
        campaignId: url.searchParams.get('campaignId') ?? undefined,
        limit: Number(url.searchParams.get('limit') ?? 50),
    });
    const kpis = await deadLetterKpis(resolved.em, resolved.scope);
    const queueMode = process.env.QUEUE_STRATEGY === 'async' || process.env.QUEUE_STRATEGY === 'bullmq' ? 'bullmq' : 'local';
    return NextResponse.json({ items, kpis, queueMode });
}
export const openApi = v011OpenApi({
    summary: 'List dead-letter jobs',
    methods: {
        GET: {
            summary: 'List dead-letter jobs',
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
