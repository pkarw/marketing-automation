import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
export async function requireMarketingScope(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return { error: organizationScopeRequiredResponse() };
    return { auth, scope: { tenantId: auth.tenantId, organizationId } };
}
export function salesChannelFrom(req: Request): string | null {
    const value = new URL(req.url).searchParams.get('salesChannelId');
    return value && value.trim() ? value.trim() : null;
}
