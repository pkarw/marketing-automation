import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { loadIncrementalLift } from "../../../../lib/analytics/lift.js";
import { resolveBaseCurrencyCode } from "../../../../lib/analytics/revenue.js";
import { readPathUuid } from "../../../shared.js";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.analytics.view'] },
};
export const metadata = routeMetadata;
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req, 2);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const url = new URL(req.url);
    const stream = url.searchParams.get('stream') === 'deals' ? 'deals' : 'orders';
    const salesChannelId = url.searchParams.get('salesChannelId');
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const currency = await resolveBaseCurrencyCode(container, { tenantId: auth.tenantId, organizationId });
    const report = await loadIncrementalLift(em, { tenantId: auth.tenantId, organizationId }, id, {
        stream,
        salesChannelId,
        currency,
    });
    if (!report)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(report);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read holdouts/id/lift",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read holdouts/id/lift",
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
