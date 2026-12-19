import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { loadRevenueDetails } from "../../../../../../lib/analytics/revenue.js";
import { ATTRIBUTION_CONFIG_KEY, DEFAULT_ATTRIBUTION_CONFIG, readAttributionConfig } from "../../../../../../lib/attribution-config.js";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view'] },
};
export const metadata = routeMetadata;
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    const sourceId = parts[parts.length - 2] ?? '';
    const sourceType = parts[parts.length - 3] ?? '';
    if (!sourceType || !sourceId)
        return NextResponse.json({ error: 'Missing source' }, { status: 400 });
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    let config = DEFAULT_ATTRIBUTION_CONFIG;
    try {
        const service = container.resolve<{
            getValue: (m: string, n: string, o?: {
                scope?: unknown;
            }) => Promise<unknown>;
        }>('moduleConfigService');
        config = readAttributionConfig(await service.getValue('marketing_automation', ATTRIBUTION_CONFIG_KEY, { scope: { tenantId: auth.tenantId, organizationId } }));
    }
    catch {
        config = DEFAULT_ATTRIBUTION_CONFIG;
    }
    const url = new URL(req.url);
    const modelParam = url.searchParams.get('model');
    const model = modelParam === 'first_touch' || modelParam === 'linear' || modelParam === 'last_touch' ? modelParam : config.model;
    const streamParam = url.searchParams.get('stream');
    const stream = streamParam === 'orders' || streamParam === 'deals' ? streamParam : 'split';
    const revenueMode = url.searchParams.get('revenueMode') === 'gross_placed' ? 'gross_placed' : config.revenueMode;
    const to = url.searchParams.get('to') ? new Date(url.searchParams.get('to') as string) : new Date();
    const from = url.searchParams.get('from') ? new Date(url.searchParams.get('from') as string) : new Date(to.getTime() - 30 * 86400000);
    const result = await loadRevenueDetails(em, { tenantId: auth.tenantId, organizationId }, sourceType, sourceId, {
        model,
        from,
        to,
        stream,
        revenueMode,
        config,
    }, container);
    return NextResponse.json(result);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read analytics/revenue/sourceType/sourceId/details",
    pathParams: z.object({ "sourceType": z.string().min(1), "sourceId": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read analytics/revenue/sourceType/sourceId/details",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
