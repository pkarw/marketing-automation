import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { previewPlaybook } from "../../../../lib/playbooks.js";
import { resolveStaffScope, v100OpenApi } from "../../../v100-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.playbooks.view'] },
};
export async function GET(req: Request, ctx: {
    params: Promise<{
        id: string;
    }>;
}) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    try {
        const { id } = await ctx.params;
        const preview = previewPlaybook(id);
        if (!preview)
            return NextResponse.json({ error: 'Not found' }, { status: 404 });
        return NextResponse.json(preview);
    }
    catch {
        return NextResponse.json({ playbook: null, preview: null });
    }
}
export const openApi: OpenApiRouteDoc = v100OpenApi({
    summary: 'Preview a playbook before install',
    methods: { GET: {
            summary: 'Preview a playbook before install',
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
