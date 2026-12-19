import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { subjectInvoiceGuard } from "../../../lib/invoice-guard.js";
import { hasSales } from "../../../lib/capabilities.js";
import { loadOpenQuotesForCustomers, loadRecurrencesForCustomers } from "../../../lib/external/sales-docs.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view'] },
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const url = new URL(req.url);
    const entityId = url.searchParams.get('entityId') ?? '';
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const guard = await subjectInvoiceGuard(em, scope, entityId);
    let quotes: Array<Record<string, unknown>> = [];
    let recurrences: Array<Record<string, unknown>> = [];
    if (await hasSales(em) && entityId) {
        quotes = await loadOpenQuotesForCustomers(em, scope, [entityId]).catch(() => []);
        recurrences = await loadRecurrencesForCustomers(em, scope, [entityId]).catch(() => []);
    }
    return NextResponse.json({
        invoiceGuard: guard,
        quotes: quotes.slice(0, 3).map((quote) => ({
            quoteNumber: quote.quote_number,
            validUntil: quote.valid_until,
        })),
        recurrences: recurrences.slice(0, 3).map((row) => ({
            nextInvoiceOn: row.next_invoice_on,
            frequency: row.frequency,
            cancelRequestedAt: row.cancel_requested_at,
        })),
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read crm/b2b",
    methods: {
        GET: {
            summary: "Read crm/b2b",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
