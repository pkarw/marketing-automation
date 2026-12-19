import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { listActivePromotions, promotionSummary } from "../../lib/coupons.js";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export const metadata = routeMetadata;
export async function GET(req) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ items: [] }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const url = new URL(req.url);
    const container = await createRequestContainer();
    const em = container.resolve('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const id = url.searchParams.get('id');
    if (id) {
        const summary = await promotionSummary(em, scope, id);
        return NextResponse.json({ item: summary });
    }
    const items = await listActivePromotions(em, scope, url.searchParams.get('search') ?? '');
    return NextResponse.json({ items });
}
export const openApi = {
    tag: 'Marketing Automation',
    summary: "Read promotions",
    methods: {
        GET: {
            summary: "Read promotions",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
