import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema, marketingPageQuerySchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingContentBlock } from "../../data/entities.js";
import { contentBlockCreateSchema } from "../../data/validators.js";
import { findAndCountWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse, executeMarketingCommand } from "../command-route.js";
/**
 * Reusable HTML blocks: list and create.
 *
 * **Hand-written rather than `makeCrudRoute`, deliberately.** The platform factory is the default for a plain
 * CRUD entity and brings listing, sorting and locking for free — but every other write in this module goes
 * through an explicit route with `enforceCommandOptimisticLock`, and two CRUD styles in one module is worse
 * for a reader than either style alone. Recorded in the spec as a candidate for conversion if the module ever
 * grows a second CRUD entity, at which point the factory earns its wiring.
 */
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
const MAX_PAGE_SIZE = 100;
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
    const page = Math.max(Number.parseInt(url.searchParams.get('page') ?? '1', 10) || 1, 1);
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const [items, total] = await findAndCountWithDecryption(em, MarketingContentBlock, { ...scope, deletedAt: null }, { orderBy: { key: 'ASC' }, limit: pageSize, offset: (page - 1) * pageSize }, scope);
    return NextResponse.json({
        items: items.map((block) => ({
            id: block.id,
            key: block.key,
            name: block.name,
            html: block.html,
            // Every list row carries its version, so an edit form can send it back without a second read.
            updatedAt: block.updatedAt.toISOString(),
        })),
        total,
        page,
        pageSize,
    });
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
    const parsed = contentBlockCreateSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return NextResponse.json({ error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        id: string;
        updatedAt: string;
    }>({
        req,
        container,
        auth,
        commandId: 'marketing_automation.content_blocks.create',
        input: parsed.data,
        resourceKind: 'marketing_automation.content_block',
        operation: 'create',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read content-blocks",
    methods: {
        GET: {
            summary: "List reusable content blocks",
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
            summary: "Create a content block",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: contentBlockCreateSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
