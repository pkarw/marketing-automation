import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { buildRequestCommandContext, readPathUuid } from "../../../shared.js";
import { commandJsonResponse } from "../../../command-route.js";
import { MarketingCampaign } from "../../../../data/entities.js";
import { applyBroadcastWinnerConfig, canApplyBroadcastWinner } from "../../../../lib/broadcast/apply-winner.js";
import { loadBroadcastVariantStats } from "../../../../lib/analytics/broadcast-variants.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/**
 * Ends an A/B test by promoting the winning lane.
 *
 * Behind `campaigns.manage` rather than a reporting permission: this REWRITES the campaign. Somebody
 * who may read results is not necessarily somebody who may change what customers receive next.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.publish'] },
};
export const metadata = routeMetadata;
function readCampaignId(req: Request): string | null {
    // .../campaigns/<id>/apply-split-winner
    return readPathUuid(req, 2);
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    /**
     * A scope that cannot be resolved is a 400, never a 401.
     *
     * `apiFetch` reads 401 as an expired session: it refreshes, succeeds, returns to the same page and
     * refreshes again — so answering 401 for "All organizations" did not fail, it looped for ever. The
     * resolver also recovers the actor's own organization where that is still the actor's tenant, which is
     * what keeps a super-admin's own configuration visible instead of unreachable.
     */
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readCampaignId(req);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const body = await req.json().catch(() => null) as {
        updatedAt?: string;
        stepId?: string;
        variantKey?: string;
    } | null;
    if (!body)
        return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const campaign = await findOneWithDecryption(em, MarketingCampaign, {
        id,
        tenantId: auth.tenantId,
        organizationId,
        deletedAt: null,
    }, undefined, { tenantId: auth.tenantId, organizationId: organizationId });
    if (!campaign)
        return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
    if (campaign.mode === 'broadcast') {
        const variantKey = typeof body.variantKey === 'string' ? body.variantKey.trim() : '';
        if (!variantKey)
            return NextResponse.json({ error: 'variantKey is required' }, { status: 400 });
        const stats = await loadBroadcastVariantStats(em, campaign.id, { tenantId: auth.tenantId, organizationId });
        const winner = stats.find((row) => row.variantId === variantKey);
        if (!winner)
            return NextResponse.json({ error: 'Variant not found' }, { status: 404 });
        if (!canApplyBroadcastWinner(winner.ordersCount)) {
            return NextResponse.json({
                error: 'Sample too small',
                code: 'marketing_automation.broadcast.sampleTooSmall',
                ordersCount: winner.ordersCount,
            }, { status: 409 });
        }
        campaign.broadcastConfig = applyBroadcastWinnerConfig(campaign.broadcastConfig ?? null, variantKey);
        campaign.updatedAt = new Date();
        await em.flush();
        return NextResponse.json({
            id: campaign.id,
            updatedAt: campaign.updatedAt.toISOString(),
            variantKey,
            winnerVariantId: variantKey,
        });
    }
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { result, logEntry } = await commandBus.execute<Record<string, unknown>, unknown>('marketing_automation.campaigns.apply_split_winner', {
            // Deliberately NOT `?? ''`: an empty string is a value, and the platform guard only falls back
            // to the extension header when the expected version is absent. Defaulting it silently turned
            // the optimistic lock into a no-op for any client that sends the version as a header — which is
            // what this endpoint's own description promises to honour.
            input: { id, updatedAt: body.updatedAt, stepId: body.stepId ?? '', variantKey: body.variantKey ?? '' },
            ctx: buildRequestCommandContext(container, auth, req),
        });
        return commandJsonResponse(result, 200, logEntry);
    }
    catch (error) {
        if (error instanceof CrudHttpError) {
            return NextResponse.json(error.body, { status: error.status });
        }
        throw error;
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run campaigns/id/apply-split-winner",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Promote the winning variant of a split",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
                { status: 409, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
