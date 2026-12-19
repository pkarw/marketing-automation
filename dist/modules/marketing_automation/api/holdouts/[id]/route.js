import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { readPathUuid } from "../../shared.js";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
const routeMetadata = {
    PATCH: { requireAuth: true, requireFeatures: ['marketing_automation.holdout.manage'] },
};
export const metadata = routeMetadata;
const patchSchema = z.object({
    name: z.string().trim().min(1).max(120).optional(),
    holdoutPercent: z.number().min(5).max(20).optional(),
    status: z.enum(['draft', 'active', 'ended']).optional(),
    endsAt: z.string().datetime().nullable().optional(),
    autoEnd: z.boolean().optional(),
});
export async function PATCH(req) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand({
        req, container, auth,
        commandId: 'marketing_automation.holdouts.update',
        input: { id, ...parsed.data },
        resourceKind: 'marketing_automation.holdout',
        resourceId: id,
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi = {
    tag: 'Marketing Automation',
    summary: "Update holdouts/id",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        PATCH: {
            summary: "Update holdouts/id",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: patchSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
