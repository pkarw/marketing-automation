import type { EntityManager } from "@mikro-orm/postgresql";
import { NextResponse } from "next/server";
import { getAuthFromRequest, type AuthContext } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer, type AppContainer } from "@open-mercato/shared/lib/di/container";
import { resolveOrganizationScopeForRequest } from "@open-mercato/core/modules/directory/utils/organizationScope";
export type MarketingScope = {
    tenantId: string;
    organizationId: string;
};
export type ResolvedRouteContext = {
    auth: AuthContext;
    container: AppContainer;
    em: EntityManager;
    scope: MarketingScope;
    dispose: () => Promise<void>;
};
export async function resolveMarketingRouteContext(req: Request): Promise<{
    ok: true;
    ctx: ResolvedRouteContext;
} | {
    ok: false;
    response: NextResponse;
}> {
    const auth = await getAuthFromRequest(req);
    if (!auth?.sub || !auth.tenantId) {
        return { ok: false, response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    }
    const container = await createRequestContainer();
    const dispose = async () => {
        const disposable = container as unknown as {
            dispose?: () => Promise<void>;
        };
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
        const em = container.resolve<EntityManager>('em');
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
export function extractOptimisticLockDate(req: Request): Date | null {
    const header = req.headers.get('x-if-unmodified-since') ?? req.headers.get('if-unmodified-since');
    if (!header)
        return null;
    const parsed = new Date(header);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}
