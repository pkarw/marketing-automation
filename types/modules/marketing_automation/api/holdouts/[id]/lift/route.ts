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
