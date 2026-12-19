import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingQuizConfig } from "../../../../data/entities.js";
import { loadCatalogAvailability } from "../../../../lib/quizzes.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export const metadata = { GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] } };
function readId(req: Request) {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.indexOf('quizzes') + 1] ?? '';
}
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const productId = new URL(req.url).searchParams.get('productId') ?? '';
    if (!productId)
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const quiz = await findOneWithDecryption(em, MarketingQuizConfig, { id: readId(req), tenantId: auth.tenantId, organizationId }, undefined, { tenantId: auth.tenantId, organizationId: organizationId });
    if (!quiz)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const availability = await loadCatalogAvailability(em, { tenantId: auth.tenantId, organizationId }, productId);
    return NextResponse.json(availability);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read quizzes/id/availability",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read quizzes/id/availability",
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
};
