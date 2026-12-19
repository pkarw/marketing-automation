import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingRfmSnapshot } from "../../../data/entities.js";
import { RFM_GROUPS } from "../../../lib/engine/rfm-groups.js";
import { refreshRfmSnapshots } from "../../../lib/rfm-snapshots.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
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
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    let rows = await findWithDecryption(em, MarketingRfmSnapshot, scope, undefined, scope);
    if (rows.length === 0) {
        await refreshRfmSnapshots(em, scope, new Date());
        rows = await findWithDecryption(em, MarketingRfmSnapshot, scope, undefined, scope);
    }
    const counts = Object.fromEntries(RFM_GROUPS.map((group) => [group, 0])) as Record<(typeof RFM_GROUPS)[number], number>;
    for (const row of rows) {
        if (row.currentGroup in counts)
            counts[row.currentGroup as (typeof RFM_GROUPS)[number]] += 1;
    }
    return NextResponse.json({
        total: rows.length,
        groups: RFM_GROUPS.map((group) => ({ group, count: counts[group] })),
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read rfm/distribution",
    methods: {
        GET: {
            summary: "Read rfm/distribution",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
