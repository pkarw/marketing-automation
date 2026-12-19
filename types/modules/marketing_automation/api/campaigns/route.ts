import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema, marketingPageQuerySchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingCampaign, MarketingCampaignTrigger } from "../../data/entities.js";
import { campaignDefinitionSchema } from "../../data/validators.js";
import { findTrigger } from "../../lib/trigger-catalog.js";
import { sweepSourceCatalog } from "../../lib/sweep-sources.js";
import { buildRequestCommandContext, commandErrorResponse } from "../shared.js";
import { parseSalesChannelFilter, salesChannelWhere } from "../../lib/channel-filter.js";
import { findAndCountWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse } from "../command-route.js";
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
const createBodySchema = z.object({
    name: z.string().min(1),
    description: z.string().nullable().optional(),
});
const MAX_PAGE_SIZE = 100;
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId) {
        return NextResponse.json({ items: [], total: 0 }, { status: 401 });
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
    const url = new URL(req.url);
    const pageSize = Math.min(Math.max(Number.parseInt(url.searchParams.get('pageSize') ?? '25', 10) || 25, 1), MAX_PAGE_SIZE);
    const page = Math.max(Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1, 1);
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const channelFilter = parseSalesChannelFilter(url.searchParams.get('salesChannelId'));
    const [campaigns, total] = await findAndCountWithDecryption(em, MarketingCampaign, { ...scope, deletedAt: null, ...salesChannelWhere(channelFilter) }, { orderBy: { updatedAt: 'DESC' }, limit: pageSize, offset: (page - 1) * pageSize }, scope);
    // One query for every campaign's triggers rather than one per row.
    const triggers = campaigns.length
        ? await findWithDecryption(em, MarketingCampaignTrigger, { campaignId: { $in: campaigns.map((c) => c.id) }, ...scope }, undefined, scope)
        : [];
    const sweepLabels = new Map(sweepSourceCatalog().map((source) => [source.id, source.labelKey]));
    const triggersByCampaign = new Map<string, MarketingCampaignTrigger[]>();
    for (const trigger of triggers) {
        const list = triggersByCampaign.get(trigger.campaignId) ?? [];
        list.push(trigger);
        triggersByCampaign.set(trigger.campaignId, list);
    }
    return NextResponse.json({
        items: campaigns.map((campaign) => {
            const definition = campaignDefinitionSchema.safeParse(campaign.definition);
            return {
                id: campaign.id,
                name: campaign.name,
                description: campaign.description ?? null,
                isEnabled: campaign.isEnabled,
                // So the list can tell an automatic pause from a deliberate one; null means nobody's guardrail did it.
                breakerTrippedAt: campaign.breakerTrippedAt ? campaign.breakerTrippedAt.toISOString() : null,
                mode: campaign.mode ?? 'journey',
                origin: campaign.origin ?? null,
                reviewedAt: campaign.reviewedAt ? campaign.reviewedAt.toISOString() : null,
                broadcastConfig: campaign.broadcastConfig ?? null,
                stepCount: definition.success ? definition.data.steps.length : 0,
                /**
                 * Each trigger with the key that names it in words.
                 *
                 * The list used to print `customers.person.created` and `1d`, which is the engine talking to
                 * itself. Resolved here rather than on the screen because both catalogues import ORM entities and
                 * would drag them into the browser bundle; `labelKey` is null for anything they do not know, and
                 * the screen then falls back to the raw value rather than rendering a blank.
                 */
                triggers: (triggersByCampaign.get(campaign.id) ?? []).map((trigger) => ({
                    kind: trigger.kind,
                    eventId: trigger.eventId ?? null,
                    scheduleValue: trigger.scheduleValue ?? null,
                    sweepSource: trigger.sweepSource ?? null,
                    labelKey: trigger.kind === 'schedule'
                        ? sweepLabels.get(trigger.sweepSource ?? '') ?? null
                        : findTrigger(trigger.eventId ?? '')?.labelKey ?? null,
                })),
                // Required in every response: the canvas sends it back as the optimistic lock.
                updatedAt: campaign.updatedAt.toISOString(),
                createdAt: campaign.createdAt.toISOString(),
            };
        }),
        total,
        page,
        pageSize,
    });
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    // A 400, never a 401: see the first guard in this file.
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = createBodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { result, logEntry } = await commandBus.execute<typeof parsed.data, {
            id: string;
        }>('marketing_automation.campaigns.create', { input: parsed.data, ctx: buildRequestCommandContext(container, auth, req) });
        return commandJsonResponse({ id: result.id }, 201, logEntry);
    }
    catch (error) {
        return commandErrorResponse(error);
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read campaigns",
    methods: {
        GET: {
            summary: "List marketing campaigns",
            tags: ['Marketing Automation'],
            query: marketingPageQuerySchema,
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 409, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: "Create a marketing campaign",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: createBodySchema },
            responses: [{ status: 201, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 409, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
