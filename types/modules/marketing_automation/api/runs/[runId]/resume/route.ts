import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { resumePausedRun } from "../../../../lib/sales-reply-pause.js";
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.publish'] },
};
export const metadata = routeMetadata;
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    const runId = parts[parts.length - 2] ?? '';
    if (!/^[0-9a-f-]{36}$/i.test(runId))
        return NextResponse.json({ error: 'Missing run' }, { status: 400 });
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const resumed = await resumePausedRun(em, { tenantId: auth.tenantId, organizationId }, runId);
    if (!resumed)
        return NextResponse.json({ error: 'Run is not paused', code: 'marketing_automation.validation.notPaused' }, { status: 409 });
    return NextResponse.json({ ok: true, runId });
}
