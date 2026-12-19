import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { loadExplainableSto, loadOrgHourlyEngagement } from "../../../lib/analytics/sto.js";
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
    const url = new URL(req.url);
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const subjectEntityId = url.searchParams.get('subjectEntityId') ?? undefined;
    const campaignId = url.searchParams.get('campaignId') ?? undefined;
    const [explanation, org] = await Promise.all([
        loadExplainableSto(em, scope, { subjectEntityId, campaignId }),
        loadOrgHourlyEngagement(em, scope, 'UTC'),
    ]);
    return NextResponse.json({ explanation, ...org });
}
