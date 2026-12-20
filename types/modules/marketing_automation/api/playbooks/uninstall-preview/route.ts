import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { NextResponse } from "next/server";
import { previewUninstall } from "../../../lib/playbooks.js";
import { resolveStaffScope, v100OpenApi } from "../../v100-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.playbooks.uninstall'] },
};
export async function GET(req: Request) {
    const resolved = await resolveStaffScope(req);
    if ('error' in resolved)
        return resolved.error;
    try {
        const installId = new URL(req.url).searchParams.get('installId') ?? '';
        return NextResponse.json(await previewUninstall(resolved.em, resolved.scope, installId) ?? { removable: [], protected: [] });
    }
    catch {
        return NextResponse.json({ removable: [], protected: [] });
    }
}
export const openApi: OpenApiRouteDoc = v100OpenApi({
    summary: 'Preview playbook uninstall',
    methods: { GET: {
            summary: 'Preview playbook uninstall',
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
