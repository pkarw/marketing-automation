import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { banditPerformance } from "../../../lib/bandit.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export async function GET(req) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const campaignId = new URL(req.url).pathname.split('/').filter(Boolean).at(-1) ?? '';
    const em = (await createRequestContainer()).resolve('em');
    return NextResponse.json(await banditPerformance(em, { tenantId: auth.tenantId, organizationId }, campaignId));
}
