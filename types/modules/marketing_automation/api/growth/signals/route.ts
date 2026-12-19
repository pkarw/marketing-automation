import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { listGrowthSignals } from "../../../lib/growth.js";
import { resolveBaseCurrencyCode } from "../../../lib/analytics/revenue.js";
export const metadata = { GET: { requireAuth: true, requireFeatures: ['marketing_automation.growth.view'] } };
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const status = new URL(req.url).searchParams.get('status') ?? undefined;
    const scope = { tenantId: auth.tenantId, organizationId };
    const inbox = await listGrowthSignals(em, scope, status ?? undefined);
    const currency = await resolveBaseCurrencyCode(container, scope);
    return NextResponse.json({ ...inbox, currency });
}
