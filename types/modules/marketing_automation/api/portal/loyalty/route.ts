import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { getCustomerAuthFromRequest } from "@open-mercato/core/modules/customer_accounts/lib/customerAuth";
import { customerLoyaltySummary } from "../../../lib/loyalty.js";
export const metadata = {
    GET: { requireCustomerAuth: true, requireCustomerFeatures: ['portal.marketing.loyalty.view'] },
};
export async function GET(req: Request) {
    const auth = await getCustomerAuthFromRequest(req);
    if (!auth)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    if (!auth.personEntityId || !auth.tenantId || !auth.orgId) {
        return NextResponse.json({ error: 'This account is not linked to a person record', code: 'marketing_automation.errors.portalNotLinked' }, { status: 403 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const summary = await customerLoyaltySummary(em, { tenantId: auth.tenantId, organizationId: auth.orgId }, auth.personEntityId);
    return NextResponse.json(summary);
}
