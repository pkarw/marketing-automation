import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingCampaign, MarketingCampaignTrigger } from "../../../data/entities.js";
import { campaignDefinitionSchema } from "../../../data/validators.js";
import { buildRequestCommandContext, commandErrorResponse, readPathUuid } from "../../shared.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse } from "../../command-route.js";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    DELETE: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
function readId(req: Request): string | null {
    return readPathUuid(req, 1);
}
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    /**
     * A scope that cannot be resolved is a 400, never a 401.
     *
     * `apiFetch` reads 401 as an expired session: it refreshes, succeeds, returns to the same page and
     * refreshes again — so answering 401 for "All organizations" did not fail, it looped for ever.
     */
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readId(req);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const campaign = await findOneWithDecryption(em, MarketingCampaign, { id, ...scope, deletedAt: null }, undefined, scope);
    if (!campaign)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const triggers = await findWithDecryption(em, MarketingCampaignTrigger, { campaignId: campaign.id, ...scope }, undefined, scope);
    // Parsed rather than passed through raw: a definition written by an older version of the
    // module gets its defaults filled in here instead of surprising the canvas.
    const definition = campaignDefinitionSchema.parse(campaign.definition);
    return NextResponse.json({
        id: campaign.id,
        name: campaign.name,
        description: campaign.description ?? null,
        isEnabled: campaign.isEnabled,
        definition,
        triggers: triggers.map((trigger) => trigger.kind === 'event'
            ? {
                kind: 'event' as const,
                eventId: trigger.eventId,
                ...(trigger.sweepParams && Object.keys(trigger.sweepParams).length > 0
                    ? { filters: trigger.sweepParams }
                    : {}),
            }
            : {
                kind: 'schedule' as const,
                scheduleValue: trigger.scheduleValue,
                reentryAfterDays: trigger.reentryAfterDays ?? null,
                sweepSource: trigger.sweepSource ?? 'customers',
                sweepParams: trigger.sweepParams ?? {},
            }),
        updatedAt: campaign.updatedAt.toISOString(),
        createdAt: campaign.createdAt.toISOString(),
        mode: campaign.mode ?? 'journey',
        broadcastConfig: campaign.broadcastConfig ?? null,
        origin: campaign.origin ?? null,
        reviewedAt: campaign.reviewedAt ? campaign.reviewedAt.toISOString() : null,
    });
}
export async function DELETE(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // A 400, never a 401: see the first guard in this file.
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readId(req);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { logEntry } = await commandBus.execute('marketing_automation.campaigns.delete', {
            input: { id },
            ctx: buildRequestCommandContext(container, auth, req),
        });
        return commandJsonResponse({ ok: true }, 200, logEntry);
    }
    catch (error) {
        // A delete carries an expected version too, so 409 is a real outcome here and not a server fault.
        return commandErrorResponse(error);
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read campaigns/id",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Get a campaign with its full authored graph",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        DELETE: {
            summary: "Delete a campaign",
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
