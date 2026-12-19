import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { crmFatigueBudget } from "../../../../lib/fatigue.js";
export const metadata = { GET: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view'] } };
function readId(req) {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.indexOf('crm') + 1] ?? '';
}
export async function GET(req) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve('em');
    return NextResponse.json(await crmFatigueBudget(em, { tenantId: auth.tenantId, organizationId }, readId(req), new Date()));
}
export const openApi = {
    tag: 'Marketing Automation',
    summary: "Read crm/personId/fatigue-budget",
    pathParams: z.object({ "personId": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read crm/personId/fatigue-budget",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
