import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { USER_DEVICES } from "../../../lib/external/tables.js";
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.test_dispatch'] },
};
export const metadata = routeMetadata;
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId || !auth.sub)
        return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    let devices = 0;
    try {
        const rows = await em.execute<Array<{
            id: string;
        }>>(`select id from ${USER_DEVICES} where user_id = ? and tenant_id = ? limit 5`, [auth.sub, auth.tenantId]);
        devices = rows.length;
    }
    catch {
        devices = 0;
    }
    if (devices === 0) {
        return NextResponse.json({ ok: false, code: 'marketing_automation.push.noDevice', error: 'No registered device' }, { status: 409 });
    }
    const body = await req.json().catch(() => ({})) as {
        title?: string;
        body?: string;
    };
    try {
        const { sendCustomPush } = await import("@open-mercato/core/modules/push_notifications/lib/send-custom-push");
        const result = await sendCustomPush({
            resolve: (name) => container.resolve(name),
            tenantId: auth.tenantId,
            organizationId,
            userId: auth.sub,
            title: (body.title ?? 'Open Mercato test').slice(0, 65),
            body: (body.body ?? 'Staff push test').slice(0, 160),
            data: { url: '/backend/marketing/campaigns', entityType: 'test', entityId: auth.sub },
        });
        return NextResponse.json({ ok: true, enqueued: result.enqueued });
    }
    catch (error) {
        return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : 'Push failed' }, { status: 500 });
    }
}
