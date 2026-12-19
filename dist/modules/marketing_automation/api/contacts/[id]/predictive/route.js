import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { loadContactPredictive } from "../../../../lib/analytics/predictive-read.js";
import { mayReadSubjectPii, readPathUuid } from "../../../shared.js";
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
    const id = readPathUuid(req, 2);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const container = await createRequestContainer();
    if (!await mayReadSubjectPii(container, auth)) {
        return NextResponse.json({ error: 'Forbidden', code: 'marketing_automation.errors.subjectReadForbidden' }, { status: 403 });
    }
    const em = container.resolve('em');
    return NextResponse.json(await loadContactPredictive(em, { tenantId: auth.tenantId, organizationId }, id));
}
