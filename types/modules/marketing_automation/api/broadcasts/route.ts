import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { MarketingCampaign } from "../../data/entities.js";
import { sqlIn } from "../../lib/sql-in.js";
import { buildRequestCommandContext } from "../shared.js";
import { commandJsonResponse } from "../command-route.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ items: [] }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const rows = await findWithDecryption(em, MarketingCampaign, {
        tenantId: auth.tenantId,
        organizationId,
        mode: 'broadcast',
        deletedAt: null,
    }, { orderBy: { updatedAt: 'DESC' }, limit: 50 }, { tenantId: auth.tenantId, organizationId: organizationId });
    const ids = rows.map((row) => row.id);
    const sentByCampaign = new Map<string, number>();
    const openedByCampaign = new Map<string, number>();
    const clickedByCampaign = new Map<string, number>();
    if (ids.length > 0) {
        const list = sqlIn('campaign_id', ids);
        const sentRows = await em.execute<Array<{
            campaign_id: string;
            sent: number;
        }>>(`select campaign_id, count(*)::int as sent
         from marketing_message_sends
        where tenant_id = ? and organization_id = ? and ${list.clause}
        group by campaign_id`, [auth.tenantId, organizationId, ...list.params]);
        for (const row of sentRows)
            sentByCampaign.set(row.campaign_id, Number(row.sent));
        const eventRows = await em.execute<Array<{
            campaign_id: string;
            type: string;
            people: number;
        }>>(`select campaign_id, type, count(distinct run_id)::int as people
         from marketing_message_send_events
        where tenant_id = ? and organization_id = ? and ${list.clause}
          and type in ('opened', 'clicked')
        group by campaign_id, type`, [auth.tenantId, organizationId, ...list.params]);
        for (const row of eventRows) {
            const target = row.type === 'opened' ? openedByCampaign : clickedByCampaign;
            target.set(row.campaign_id, Number(row.people));
        }
    }
    return NextResponse.json({
        items: rows.map((row) => {
            const steps = (row.definition as {
                steps?: Array<{
                    type?: string;
                    params?: {
                        subject?: string;
                    };
                }>;
            } | null)?.steps ?? [];
            const subject = steps.find((step) => step.type === 'send_email')?.params?.subject ?? '';
            const sent = sentByCampaign.get(row.id) ?? 0;
            const opened = openedByCampaign.get(row.id) ?? 0;
            const clicked = clickedByCampaign.get(row.id) ?? 0;
            return {
                id: row.id,
                name: row.name,
                subject,
                isEnabled: row.isEnabled,
                origin: row.origin ?? null,
                reviewedAt: row.reviewedAt?.toISOString() ?? null,
                broadcastConfig: row.broadcastConfig ?? null,
                updatedAt: row.updatedAt.toISOString(),
                metrics: {
                    sent,
                    opened,
                    clicked,
                    openRate: sent > 0 ? opened / sent : null,
                    ctr: sent > 0 ? clicked / sent : null,
                },
            };
        }),
    });
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const body = await req.json().catch(() => null);
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { result, logEntry } = await commandBus.execute('marketing_automation.broadcasts.create', {
            input: body ?? {},
            ctx: buildRequestCommandContext(container, auth, req),
        });
        return commandJsonResponse(result, 200, logEntry);
    }
    catch (error) {
        if (error instanceof CrudHttpError)
            return NextResponse.json(error.body, { status: error.status });
        throw error;
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read broadcasts",
    methods: {
        GET: {
            summary: "Read broadcasts",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: "Create or run broadcasts",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
