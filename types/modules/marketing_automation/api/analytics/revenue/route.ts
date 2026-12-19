import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { loadRevenueAttribution } from "../../../lib/analytics/revenue.js";
import { ATTRIBUTION_CONFIG_KEY, DEFAULT_ATTRIBUTION_CONFIG, readAttributionConfig } from "../../../lib/attribution-config.js";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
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
    const modelParam = url.searchParams.get('model');
    const model = modelParam === 'first_touch' || modelParam === 'linear' || modelParam === 'last_touch' ? modelParam : config.model;
    const streamParam = url.searchParams.get('stream');
    const stream = streamParam === 'orders' || streamParam === 'deals' ? streamParam : 'split';
    const revenueMode = url.searchParams.get('revenueMode') === 'gross_placed' ? 'gross_placed' : config.revenueMode;
    const windowDays = url.searchParams.get('windowDays') ? Number(url.searchParams.get('windowDays')) : null;
    const to = url.searchParams.get('to') ? new Date(url.searchParams.get('to') as string) : new Date();
    const from = url.searchParams.get('from') ? new Date(url.searchParams.get('from') as string) : new Date(to.getTime() - 30 * 86400000);
    const result = await loadRevenueAttribution(em, { tenantId: auth.tenantId, organizationId }, {
        model,
        windowDays: Number.isFinite(windowDays) ? windowDays : null,
        from,
        to,
        stream,
        revenueMode,
        config,
        salesChannelId: url.searchParams.get('salesChannelId'),
    }, container);
    const { touchIndex: _touchIndex, ...payload } = result;
    return NextResponse.json(payload);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read analytics/revenue",
    methods: {
        GET: {
            summary: "Read analytics/revenue",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
