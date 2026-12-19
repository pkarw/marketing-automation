import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { activateAdSyncRule } from "../../../../../lib/ad-sync.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.ads.manage'] },
};
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    const id = parts[parts.indexOf('rules') + 1] ?? '';
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const rule = await activateAdSyncRule(em, { tenantId: auth.tenantId, organizationId }, id);
    if (!rule)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ id: rule.id, status: rule.status });
}
