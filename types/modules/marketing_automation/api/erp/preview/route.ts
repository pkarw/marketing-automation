import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { previewErpBlock } from "../../../lib/erp-preload.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
};
const bodySchema = z.object({
    kind: z.enum(['erp_quote_summary', 'erp_invoice_status', 'erp_shipment_tracking', 'erp_recurring_order', 'erp_catalog_live_sku']),
    customerId: z.string().uuid().nullable().optional(),
    productId: z.string().uuid().nullable().optional(),
    simulator: z.enum(['sample', 'fallback', 'live']).optional(),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    return NextResponse.json(await previewErpBlock(em, { tenantId: auth.tenantId, organizationId }, parsed.data));
}
