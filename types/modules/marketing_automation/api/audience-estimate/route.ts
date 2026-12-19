import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import type { RbacService } from "@open-mercato/core/modules/auth/services/rbacService";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { campaignDefinitionSchema } from "../../data/validators.js";
import { estimateAudience } from "../../lib/audience/estimate.js";
/**
 * How many people an unsaved audience matches.
 *
 * The campaign estimate requires a campaign id, which a segment or a score rule does not have yet.
 * This is that same count, addressed to the expression on the screen. A sample of names is included
 * only for a caller who may read the CRM; everyone else gets the numbers.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
export const metadata = routeMetadata;
const SAMPLE_LIMIT = 5;
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const body = await req.json().catch(() => null) as {
        audience?: unknown;
    } | null;
    const parsed = campaignDefinitionSchema.shape.audience.safeParse(body?.audience ?? null);
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid audience', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const estimate = await estimateAudience(em, container, scope, parsed.data, new Date());
    const { sampleIds, ...publicEstimate } = estimate;
    /**
     * Names are a different disclosure from a count.
     *
     * `campaigns.view` is enough to ask how many. `customers.people.view` is what lets the screen
     * print who. Checked here, with `userHasAllFeatures`, because the route stays usable without it.
     */
    const rbac = container.resolve<RbacService>('rbacService');
    const mayReadPeople = await rbac.userHasAllFeatures(auth.sub, ['customers.people.view'], { tenantId: auth.tenantId, organizationId });
    if (!mayReadPeople || sampleIds.length === 0)
        return NextResponse.json(publicEstimate);
    const people = await findWithDecryption(em, CustomerEntity, { id: { $in: sampleIds }, ...scope, deletedAt: null }, undefined, scope) as Array<{
        id: string;
        displayName?: string | null;
        primaryEmail?: string | null;
    }>;
    return NextResponse.json({
        ...publicEstimate,
        sample: people.slice(0, SAMPLE_LIMIT).map((person) => ({
            id: person.id,
            displayName: person.displayName ?? null,
            email: person.primaryEmail ?? null,
        })),
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run audience-estimate",
    methods: {
        POST: {
            summary: "Create or run audience-estimate",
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
