import { NextResponse } from "next/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { getCustomerAuthFromRequest, requireCustomerFeature, type CustomerAuthContext, } from "@open-mercato/core/modules/customer_accounts/lib/customerAuth";
import type { CustomerRbacService } from "@open-mercato/core/modules/customer_accounts/services/customerRbacService";
export type PortalCustomerScope = {
    tenantId: string;
    organizationId: string;
};
export type PortalCustomerResolution = {
    auth: CustomerAuthContext;
    subjectEntityId: string;
    scope: PortalCustomerScope;
    container: Awaited<ReturnType<typeof createRequestContainer>>;
} | {
    error: NextResponse;
};
/**
 * Open Mercato v0.12 portal API contract.
 *
 * The catch-all dispatcher treats any route whose metadata does not set
 * `requireAuth: false` as a staff-authenticated route, so portal handlers must
 * opt out of staff auth and then enforce the customer session themselves.
 * The subject always comes from that session — never from a query or body id.
 */
export async function resolvePortalCustomer(req: Request, features: readonly string[]): Promise<PortalCustomerResolution> {
    const auth = await getCustomerAuthFromRequest(req, { throwOnPortalUnavailable: true });
    if (!auth) {
        return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    }
    if (!auth.personEntityId || !auth.tenantId || !auth.orgId) {
        return {
            error: NextResponse.json({ error: 'This account is not linked to a person record', code: 'marketing_automation.errors.portalNotLinked' }, { status: 403 }),
        };
    }
    const container = await createRequestContainer();
    try {
        const rbac = container.resolve('customerRbacService') as CustomerRbacService;
        await requireCustomerFeature(auth, [...features], rbac);
    }
    catch (response) {
        if (response instanceof NextResponse)
            return { error: response };
        throw response;
    }
    return {
        auth,
        subjectEntityId: auth.personEntityId,
        scope: { tenantId: auth.tenantId, organizationId: auth.orgId },
        container,
    };
}
