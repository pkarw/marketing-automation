import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema, marketingPageQuerySchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { MarketingProductWatch } from "../../data/entities.js";
import { startWatch } from "../../lib/product-watches.js";
import { resolveAvailabilityBatch } from "../../lib/availability.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { mayReadSubjectPii } from "../shared.js";
import { commandJsonResponse, executeMarketingCommand } from "../command-route.js";
/**
 * Product watches: what customers are waiting to get cheaper.
 *
 * The list is aggregated by SKU rather than listing every watch, because the operational question is about
 * DEMAND — which products people are waiting for — and a per-row list of ten thousand watches answers a
 * question nobody asks while hiding the one they do.
 */
const routeMetadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
/** The platform's ceiling, which `AGENTS.md` sets at 100. */
const MAX_WATCH_PAGE_SIZE = 100;
export const metadata = routeMetadata;
const createSchema = z.object({
    customerId: z.string().uuid(),
    sku: z.string().trim().min(1).max(120),
    /** The currency the customer is shopping in; a price drop is only meaningful within one. */
    currencyCode: z.string().trim().length(3).toUpperCase(),
});
type DemandRow = {
    sku: string;
    watch_kind?: string;
    watchers: string;
    notified: string;
    catalog_product_id?: string | null;
    catalog_variant_id?: string | null;
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ items: [] }, { status: 401 });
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
    /**
     * Capped at the platform's page size, not above it.
     *
     * `AGENTS.md` keeps `pageSize` at or below 100, and this route let a caller ask for 200 — so the one screen
     * that reads it asked for twice the ceiling every time it loaded. The cap is the limit, not a suggestion:
     * a client that asks for more gets 100 rather than an error, because the number is a page size and not a
     * request anybody needs refused.
     */
    const limit = Math.min(Math.max(Number.parseInt(url.searchParams.get('limit') ?? '50', 10) || 50, 1), MAX_WATCH_PAGE_SIZE);
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const rows = await em.getConnection().execute<DemandRow[]>(`select sku,
            watch_kind,
            max(catalog_product_id::text) as catalog_product_id,
            max(catalog_variant_id::text) as catalog_variant_id,
            count(*)::text as watchers,
            count(*) filter (where notified_at is not null)::text as notified
       from marketing_product_watches
      where tenant_id = ? and organization_id = ? and deleted_at is null
      group by sku, watch_kind
      order by count(*) desc, sku asc
      limit ?`, [scope.tenantId, scope.organizationId, limit]);
    const availabilityItems = rows
        .filter((row) => row.catalog_product_id)
        .map((row) => ({ catalogProductId: row.catalog_product_id as string, catalogVariantId: row.catalog_variant_id ?? null }));
    const availability = availabilityItems.length
        ? await resolveAvailabilityBatch(scope, availabilityItems, { bypassCache: true, container })
        : {};
    return NextResponse.json({
        items: rows.map((row) => {
            const key = `${row.catalog_product_id ?? ''}:${row.catalog_variant_id ?? ''}`;
            const stock = row.catalog_product_id ? availability[key] : undefined;
            return {
                sku: row.sku,
                watchKind: row.watch_kind ?? 'price_drop',
                watchers: Number.parseInt(row.watchers ?? '0', 10) || 0,
                notified: Number.parseInt(row.notified ?? '0', 10) || 0,
                catalogProductId: row.catalog_product_id ?? null,
                catalogVariantId: row.catalog_variant_id ?? null,
                stockState: stock?.state ?? null,
                availableQuantity: stock?.availableQuantity ?? null,
            };
        }),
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
    const parsed = createSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        const issue = parsed.error.issues[0];
        return NextResponse.json({
            error: issue ? `${issue.path.join('.') || 'payload'}: ${issue.message}` : 'Invalid payload',
            code: 'marketing_automation.validation.invalidPayload',
        }, { status: 400 });
    }
    const container = await createRequestContainer();
    if (!await mayReadSubjectPii(container, auth)) {
        return NextResponse.json({ error: 'Reading this customer needs the customers.people.view permission', code: 'marketing_automation.errors.subjectReadForbidden' }, { status: 403 });
    }
    const executed = await executeMarketingCommand<Record<string, unknown>>({
        req, container, auth,
        commandId: 'marketing_automation.watches.create',
        input: parsed.data,
        resourceKind: 'marketing_automation.product_watch',
        operation: 'create',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read watches",
    methods: {
        GET: {
            summary: "What customers are waiting to get cheaper, by SKU",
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
            summary: "Start watching a product for a customer",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: createSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
