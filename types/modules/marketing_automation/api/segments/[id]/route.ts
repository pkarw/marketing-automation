import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingSegment } from "../../../data/entities.js";
import { segmentUpdateSchema } from "../../../data/validators.js";
import { readPathUuid } from "../../shared.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
/**
 * One segment: read, edit, remove.
 *
 * The slug is not editable. Campaign audiences reference it, so a rename would silently empty every campaign
 * that targeted this segment — and unlike a broken campaign, nothing would report it.
 */
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
    DELETE: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
async function load(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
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
        return { error: organizationScopeRequiredResponse() };
    const id = readPathUuid(req, 1);
    if (!id)
        return { error: NextResponse.json({ error: 'Missing id' }, { status: 400 }) };
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const segment = await findOneWithDecryption(em, MarketingSegment, { id, ...scope, deletedAt: null }, undefined, scope);
    if (!segment)
        return { error: NextResponse.json({ error: 'Not found' }, { status: 404 }) };
    // The container travels with the loaded record so the guarded lock seam can reach the optional enterprise
    // `record_locks` service through DI — the OSS floor alone would leave this module outside that guard.
    return { em, segment, container };
}
function present(segment: MarketingSegment) {
    return {
        id: segment.id,
        slug: segment.slug,
        name: segment.name,
        description: segment.description ?? null,
        expression: segment.expression ?? null,
        updatedAt: segment.updatedAt.toISOString(),
    };
}
export async function GET(req: Request) {
    const loaded = await load(req);
    if ('error' in loaded)
        return loaded.error;
    return NextResponse.json(present(loaded.segment));
}
export async function PUT(req: Request) {
    const parsed = segmentUpdateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return NextResponse.json({
            error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
            code: 'marketing_automation.validation.invalidPayload',
        }, { status: 400 });
    }
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req, 1);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req,
        container,
        auth,
        commandId: 'marketing_automation.segments.update',
        input: { id, ...parsed.data },
        resourceKind: 'marketing_automation.segment',
        resourceId: id,
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export async function DELETE(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req, 1);
    if (!id)
        return NextResponse.json({ error: 'Missing id' }, { status: 400 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        ok: true;
    }>({
        req,
        container,
        auth,
        commandId: 'marketing_automation.segments.delete',
        input: { id },
        resourceKind: 'marketing_automation.segment',
        resourceId: id,
        operation: 'delete',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read segments/id",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read a segment",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PUT: {
            summary: "Update a segment",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: segmentUpdateSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        DELETE: {
            summary: "Remove a segment",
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
