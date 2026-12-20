import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema, marketingMethod, marketingRoute } from "./openapi.js";
export async function resolveStaffScope(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return { error: organizationScopeRequiredResponse() };
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    return {
        auth,
        container,
        em,
        scope: { tenantId: auth.tenantId, organizationId },
    };
}
export function v011Method(summary: string, mutating = false) {
    return marketingMethod({
        summary,
        ...(mutating ? { requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema } } : {}),
        responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
        errors: [
            { status: 400, description: 'Error', schema: marketingErrorSchema },
            { status: 401, description: 'Error', schema: marketingErrorSchema },
            { status: 403, description: 'Error', schema: marketingErrorSchema },
            { status: 404, description: 'Error', schema: marketingErrorSchema },
        ],
    });
}
export function v011OpenApi(doc: OpenApiRouteDoc): OpenApiRouteDoc {
    return marketingRoute(doc);
}
