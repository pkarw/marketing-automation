import { NextResponse } from "next/server";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { resolveOrganizationScopeForRequest } from "@open-mercato/core/modules/directory/utils/organizationScope";
export async function resolveMarketingRouteContext(req) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.sub || !auth.tenantId) {
        return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    }
    const container = await createRequestContainer();
    const dispose = async () => {
        const disposable = container;
        if (typeof disposable.dispose === 'function') {
            await disposable.dispose();
        }
    };
    try {
        const orgScope = await resolveOrganizationScopeForRequest({ container, auth, request: req });
        const organizationId = orgScope.selectedId ?? auth.orgId ?? orgScope.filterIds?.[0] ?? null;
        if (!organizationId) {
            await dispose();
            return {
                ok: false,
                response: NextResponse.json({ error: 'Organization scope required' }, { status: 400 }),
            };
        }
        const em = container.resolve('em');
        return {
            ok: true,
            ctx: {
                auth,
                container,
                em,
                scope: { tenantId: auth.tenantId, organizationId },
                dispose,
            },
        };
    }
    catch (error) {
        await dispose();
        throw error;
    }
}
export function extractOptimisticLockDate(req) {
    const header = req.headers.get('x-if-unmodified-since') ?? req.headers.get('if-unmodified-since');
    if (!header)
        return null;
    const parsed = new Date(header);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}
