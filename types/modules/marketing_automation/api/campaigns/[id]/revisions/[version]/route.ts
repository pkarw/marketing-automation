import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { readRevision } from "../../../../../lib/revisions.js";
import { readPathUuid } from "../../../../shared.js";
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
    const campaignId = readPathUuid(req, 3);
    const version = Number.parseInt(new URL(req.url).pathname.split('/').filter(Boolean).at(-1) ?? '', 10);
    if (!campaignId || !Number.isFinite(version))
        return NextResponse.json({ error: 'Missing id or version' }, { status: 400 });
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const revision = await readRevision(em, { tenantId: auth.tenantId, organizationId }, campaignId, version);
    if (!revision)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({
        version: revision.version,
        name: revision.name,
        definition: revision.definition,
        triggers: revision.triggers,
        origin: revision.origin ?? null,
        reviewedAt: revision.reviewedAt ? revision.reviewedAt.toISOString() : null,
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read campaigns/id/revisions/version",
    pathParams: z.object({ "id": z.string().min(1), "version": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read campaigns/id/revisions/version",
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
