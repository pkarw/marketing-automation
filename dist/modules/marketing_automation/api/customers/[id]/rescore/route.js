import { NextResponse } from "next/server";
import { rescoreSubject } from "../../../../lib/analytics.js";
import { resolveMarketingRouteContext } from "../../../../lib/scope.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view'] },
};
export async function POST(req, context) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { em, scope, dispose } = resolved.ctx;
    try {
        const { id } = await context.params;
        try {
            const result = await rescoreSubject(em, scope, id);
            return NextResponse.json(result);
        }
        catch (error) {
            if (error?.code === 'SUBJECT_ERASED') {
                return NextResponse.json({ error: 'marketing_automation.errors.subjectErased' }, { status: 409 });
            }
            throw error;
        }
    }
    finally {
        await dispose();
    }
}
