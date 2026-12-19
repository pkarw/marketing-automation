import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getCustomerAuthFromRequest } from "@open-mercato/core/modules/customer_accounts/lib/customerAuth";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingPortalMessage } from "../../../../../data/entities.js";
const routeMetadata = {
    POST: { requireAuth: false },
};
export const metadata = routeMetadata;
const bodySchema = z.object({
    type: z.enum(['impression', 'click', 'dismiss']),
});
export async function POST(req: Request, context: {
    params: Promise<{
        id: string;
    }>;
}) {
    const auth = await getCustomerAuthFromRequest(req);
    if (!auth)
        return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    if (!auth.personEntityId || !auth.tenantId || !auth.orgId) {
        return NextResponse.json({ ok: false, error: 'This account is not linked to a person record' }, { status: 403 });
    }
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ ok: false, error: 'Invalid payload' }, { status: 400 });
    const { id } = await context.params;
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId: auth.orgId };
    const row = await findOneWithDecryption(em, MarketingPortalMessage, {
        id,
        ...scope,
        customerId: auth.personEntityId,
    }, undefined, scope);
    if (!row)
        return NextResponse.json({ ok: false, error: 'Not found' }, { status: 404 });
    const now = new Date();
    if (parsed.data.type === 'impression')
        row.impressions += 1;
    if (parsed.data.type === 'click')
        row.clickedAt = now;
    if (parsed.data.type === 'dismiss')
        row.dismissedAt = now;
    await em.flush();
    return NextResponse.json({ ok: true });
}
