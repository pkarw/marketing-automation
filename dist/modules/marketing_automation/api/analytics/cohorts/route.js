import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { loadCohortRetention } from "../../../lib/analytics/cohort-read.js";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.analytics.view'] },
};
export const metadata = routeMetadata;
export async function GET(req) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const url = new URL(req.url);
    const groupBy = (url.searchParams.get('groupBy') ?? 'month');
    const em = (await createRequestContainer()).resolve('em');
    const result = await loadCohortRetention(em, { tenantId: auth.tenantId, organizationId }, {
        groupBy: ['month', 'source', 'campaign', 'channel'].includes(groupBy) ? groupBy : 'month',
        salesChannelId: url.searchParams.get('salesChannelId'),
    });
    return NextResponse.json(result);
}
