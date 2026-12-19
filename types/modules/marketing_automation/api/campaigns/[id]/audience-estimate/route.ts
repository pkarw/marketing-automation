import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingCampaign } from "../../../../data/entities.js";
import { campaignDefinitionSchema } from "../../../../data/validators.js";
import { estimateAudience } from "../../../../lib/audience/estimate.js";
import { createSqlCandidateSource } from "../../../../lib/audience/set-resolver.js";
import { countServiceGuardSubjects } from "../../../../lib/service-guard-read.js";
import { readPathUuid } from "../../../shared.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/**
 * How many customers an audience would reach.
 *
 * Takes the audience in the body rather than reading the stored one, so an author gets the number
 * for what is on their screen instead of for what they last saved — an estimate that lags the edit
 * is worse than none.
 *
 * The number is honest about what it is. A narrowing is a superset by construction, so it is only
 * an exact audience size when the whole expression could be pushed down; otherwise it is an upper
 * bound and says so, because the leaves that cannot be pushed down (`trigger.*`, an email pattern,
 * a negation) are decided per customer at send time.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export const metadata = routeMetadata;
function readCampaignId(req: Request): string | null {
    // .../campaigns/<id>/audience-estimate
    return readPathUuid(req, 2);
}
export async function POST(req: Request) {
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
    const campaignId = readCampaignId(req);
    if (!campaignId)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const body = await req.json().catch(() => null) as {
        audience?: unknown;
    } | null;
    // Reuses the definition schema's own audience rules rather than a second, looser parser.
    const parsed = campaignDefinitionSchema.shape.audience.safeParse(body?.audience ?? null);
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid audience' }, { status: 400 });
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const campaign = await findOneWithDecryption(em, MarketingCampaign, { id: campaignId, ...scope, deletedAt: null }, undefined, scope);
    if (!campaign)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const estimate = await estimateAudience(em, container, scope, parsed.data, new Date());
    const { sampleIds: _sampleIds, ...publicEstimate } = estimate;
    const openDealIds = await createSqlCandidateSource(em, scope, new Date()).openDealMembers().catch(() => []);
    const serviceGuardCount = await countServiceGuardSubjects(em, scope).catch(() => 0);
    return NextResponse.json({ ...publicEstimate, openDealCount: openDealIds.length, serviceGuardCount });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run campaigns/id/audience-estimate",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Estimate how many customers an audience reaches",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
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
