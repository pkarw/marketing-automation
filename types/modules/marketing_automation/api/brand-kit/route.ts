import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { MarketingBrandKit } from "../../data/entities.js";
import { DEFAULT_BRAND_KIT, brandKitSchema } from "../../lib/email/schema.js";
import { buildRequestCommandContext } from "../shared.js";
import { commandJsonResponse } from "../command-route.js";
import { parseSalesChannelFilter } from "../../lib/channel-filter.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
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
    const channelFilter = parseSalesChannelFilter(new URL(req.url).searchParams.get('salesChannelId'));
    const row = await findOneWithDecryption(em, MarketingBrandKit, {
        tenantId: auth.tenantId,
        organizationId,
        salesChannelId: channelFilter.mode === 'channel' ? channelFilter.salesChannelId : null,
    }, undefined, { tenantId: auth.tenantId, organizationId: organizationId });
    const parsed = brandKitSchema.safeParse(row?.kit);
    return NextResponse.json({ kit: parsed.success ? parsed.data : DEFAULT_BRAND_KIT, updatedAt: row?.updatedAt.toISOString() ?? null });
}
export async function PUT(req: Request) {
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
        const { result, logEntry } = await commandBus.execute('marketing_automation.brand_kit.upsert', {
            input: { kit: body?.kit ?? body },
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
export const openApi = {
    GET: { summary: 'Read the brand kit', tags: ['Marketing Automation'], responses: { 200: { description: 'The kit, or the defaults when none is saved' } } },
    PUT: { summary: 'Replace the brand kit', tags: ['Marketing Automation'], responses: { 200: { description: 'Saved' }, 400: { description: 'Invalid kit' } } },
};
