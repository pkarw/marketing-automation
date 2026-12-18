import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { MarketingCampaign } from "../../data/entities.js";
import { buildRequestCommandContext } from "../shared.js";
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
    const rows = await em.find(MarketingCampaign, {
        tenantId: auth.tenantId,
        organizationId,
        mode: 'broadcast',
        deletedAt: null,
    }, { orderBy: { updatedAt: 'DESC' }, limit: 50 });
    return NextResponse.json({
        items: rows.map((row) => ({
            id: row.id,
            name: row.name,
            isEnabled: row.isEnabled,
            origin: row.origin ?? null,
            reviewedAt: row.reviewedAt?.toISOString() ?? null,
            broadcastConfig: row.broadcastConfig ?? null,
            updatedAt: row.updatedAt.toISOString(),
        })),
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
        const { result } = await commandBus.execute('marketing_automation.broadcasts.create', {
            input: body ?? {},
            ctx: buildRequestCommandContext(container, auth, req),
        });
        return NextResponse.json(result);
    }
    catch (error) {
        if (error instanceof CrudHttpError)
            return NextResponse.json(error.body, { status: error.status });
        throw error;
    }
}
export const openApi = {
    GET: { summary: 'List broadcasts', tags: ['Marketing Automation'], responses: { 200: { description: 'Broadcast drafts and scheduled sends' } } },
    POST: { summary: 'Create a broadcast draft', tags: ['Marketing Automation'], responses: { 200: { description: 'Created disabled' } } },
};
