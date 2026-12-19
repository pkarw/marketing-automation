import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { listAdSyncConnections, listAdSyncRules, listAdSyncRuns } from "../../lib/ad-sync.js";
import { MarketingSegment } from "../../data/entities.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { withPrimaryRead } from "../../lib/concurrency.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.ads.view'] },
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const [connections, rules, runs, segments] = await withPrimaryRead(() => Promise.all([
        listAdSyncConnections(em, scope),
        listAdSyncRules(em, scope),
        listAdSyncRuns(em, scope),
        findWithDecryption(em, MarketingSegment, { ...scope, deletedAt: null }, { orderBy: { name: 'ASC' }, limit: 100 }, scope),
    ]));
    const names = new Map(segments.map((segment) => [segment.id, segment.name]));
    return NextResponse.json({
        connections,
        segments: segments.map((segment) => ({ id: segment.id, name: segment.name })),
        rules: rules.map((rule) => ({
            id: rule.id,
            segmentId: rule.segmentId ?? null,
            segmentName: rule.segmentId ? names.get(rule.segmentId) ?? null : null,
            platform: rule.platform,
            mode: rule.mode,
            status: rule.status,
            excludeRecentBuyers: rule.excludeRecentBuyers,
            excludeHoldout: rule.excludeHoldout,
            excludeDebtors: rule.excludeDebtors,
            lastRunAt: rule.lastRunAt?.toISOString() ?? null,
            lastMatchRate: rule.lastMatchRate ?? null,
        })),
        runs: runs.map((run) => ({
            id: run.id,
            ruleId: run.ruleId,
            status: run.status,
            addedCount: run.addedCount,
            removedCount: run.removedCount,
            filteredCount: run.filteredCount,
            matchRate: run.matchRate ?? null,
            error: run.error ?? null,
            createdAt: run.createdAt.toISOString(),
        })),
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read ad-sync",
    methods: {
        GET: {
            summary: "Read ad-sync",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
