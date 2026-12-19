import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.ads.manage'] },
};
const bodySchema = z.object({
    segmentId: z.string().uuid(),
    platform: z.enum(['meta', 'google', 'linkedin', 'webhook']),
    mode: z.enum(['include', 'suppress']),
    excludeRecentBuyers: z.boolean().optional(),
    excludeRecentBuyerDays: z.union([z.literal(14), z.literal(30)]).optional(),
    excludeHoldout: z.boolean().optional(),
    excludeDebtors: z.boolean().optional(),
    frequency: z.enum(['6h', 'daily', 'manual']).optional(),
    audienceLabel: z.string().max(120).optional(),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        id: string;
        status: string;
        funnel: unknown;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.ad_sync.create_rule',
        input: parsed.data,
        resourceKind: 'marketing_automation.ad_sync_rule',
        operation: 'create',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
