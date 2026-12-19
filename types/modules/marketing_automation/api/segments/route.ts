import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema, marketingPageQuerySchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingSegment } from "../../data/entities.js";
import { segmentCreateSchema } from "../../data/validators.js";
import { findAndCountWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse, executeMarketingCommand } from "../command-route.js";
/**
 * Saved segments: list and create.
 *
 * A segment is a named audience expression and nothing more — the same condition tree a campaign uses, stored
 * so several campaigns can share it and so a person can be told which segments they are in.
 *
 * The list deliberately carries NO member counts. Counting a segment means resolving its membership, which is
 * a scan for any expression the database cannot narrow; doing that for twenty segments to render one screen
 * would make the screen the most expensive page in the module. Size is asked for one segment at a time.
 */
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
/**
 * How many times a losing insert re-derives its slug before the name is the author's problem.
 *
 * Small on purpose: this only runs when two writes collide on the same name at the same instant,
 * and a name that collides five times in a row is a naming problem rather than a race.
 */
export const metadata = routeMetadata;
const MAX_PAGE_SIZE = 100;
function present(segment: MarketingSegment) {
    return {
        id: segment.id,
        slug: segment.slug,
        name: segment.name,
        description: segment.description ?? null,
        expression: segment.expression ?? null,
        updatedAt: segment.updatedAt.toISOString(),
        origin: segment.origin ?? null,
        reviewedAt: segment.reviewedAt ? segment.reviewedAt.toISOString() : null,
    };
}
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ items: [], total: 0 }, { status: 401 });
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
    const url = new URL(req.url);
    const pageSize = Math.min(Math.max(Number.parseInt(url.searchParams.get('pageSize') ?? '50', 10) || 50, 1), MAX_PAGE_SIZE);
    /**
     * A page NUMBER, one-based, like every other list in the platform.
     *
     * It answered `total` and honoured `pageSize` and had no way to ask for the second page, so a tenant past the
     * first fifty segments could see the count of what they had and never reach it — including from the audience
     * builder, which reads this endpoint to offer saved segments.
     */
    const page = Math.max(Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1, 1);
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const [items, total] = await findAndCountWithDecryption(em, MarketingSegment, { ...scope, deletedAt: null }, { orderBy: { name: 'ASC', id: 'ASC' }, limit: pageSize, offset: (page - 1) * pageSize }, scope);
    return NextResponse.json({ items: items.map(present), total, page, pageSize });
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    // A scope that cannot be resolved is a 400, never a 401: `apiFetch` reads 401 as an expired session and
    // loops. See the first guard in this file.
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = segmentCreateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return NextResponse.json({
            error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
            code: 'marketing_automation.validation.invalidPayload',
        }, { status: 400 });
    }
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req,
        container,
        auth,
        commandId: 'marketing_automation.segments.create',
        input: parsed.data,
        resourceKind: 'marketing_automation.segment',
        operation: 'create',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read segments",
    methods: {
        GET: {
            summary: "List saved segments",
            tags: ['Marketing Automation'],
            query: marketingPageQuerySchema,
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: "Create a segment",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: segmentCreateSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
