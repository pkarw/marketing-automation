import { NextResponse } from "next/server";
import { customerLoyaltySummary } from "../../../lib/loyalty.js";
import { resolvePortalCustomer } from "../../../lib/portal-auth.js";
export const metadata = {
    GET: {
        requireAuth: false,
        requireCustomerAuth: true,
        requireCustomerFeatures: ['portal.marketing.loyalty.view'],
    },
};
export async function GET(req) {
    const resolved = await resolvePortalCustomer(req, ['portal.marketing.loyalty.view']);
    if ('error' in resolved)
        return resolved.error;
    const em = resolved.container.resolve('em');
    const summary = await customerLoyaltySummary(em, resolved.scope, resolved.subjectEntityId);
    return NextResponse.json(summary);
}
