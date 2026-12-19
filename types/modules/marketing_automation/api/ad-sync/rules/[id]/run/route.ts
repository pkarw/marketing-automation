import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../../../command-route.js";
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
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        status: string;
        added: number;
        removed: number;
        funnel: unknown;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.ad_sync.run_rule',
        input: { id },
        resourceKind: 'marketing_automation.ad_sync_rule',
        resourceId: id,
        operation: 'custom',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
