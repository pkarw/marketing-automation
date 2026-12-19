import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getCustomerAuthFromRequest } from "@open-mercato/core/modules/customer_accounts/lib/customerAuth";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingPortalMessage } from "../../../data/entities.js";
import { pickPortalMessage } from "../../../lib/engine/portal-message.js";
const routeMetadata = {
    GET: { requireCustomerAuth: true, requireCustomerFeatures: ['portal.marketing.messages.view'] },
};
export const metadata = routeMetadata;
export async function GET(req: Request) {
    const auth = await getCustomerAuthFromRequest(req);
    if (!auth)
        return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    if (!auth.personEntityId || !auth.tenantId || !auth.orgId) {
        return NextResponse.json({ ok: false, error: 'This account is not linked to a person record' }, { status: 403 });
    }
    const placement = new URL(req.url).searchParams.get('placement') === 'home' ? 'home' : 'dashboard';
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId: auth.orgId };
    const rows = await findWithDecryption(em, MarketingPortalMessage, {
        ...scope,
        customerId: auth.personEntityId,
    }, { orderBy: { createdAt: 'DESC' }, limit: 50 }, scope);
    const picked = pickPortalMessage(rows.map((row) => ({
        id: row.id,
        priority: row.priority,
        createdAt: row.createdAt,
        placement: row.placement,
        expiresAt: row.expiresAt ?? null,
        dismissedAt: row.dismissedAt ?? null,
        clickedAt: row.clickedAt ?? null,
    })), placement, new Date());
    const message = picked ? rows.find((row) => row.id === picked.id) ?? null : null;
    return NextResponse.json({
        ok: true,
        message: message ? {
            id: message.id,
            variant: message.variant,
            title: message.title,
            body: message.body,
            ctaLabel: message.ctaLabel ?? null,
            ctaUrl: message.ctaUrl ?? null,
            couponCode: message.couponCode ?? null,
            isServiceNotice: message.isServiceNotice,
        } : null,
    });
}
