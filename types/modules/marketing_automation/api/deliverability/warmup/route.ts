import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { createWarmupDraft, warmupDashboard } from "../../../lib/warmup.js";
import { COMMUNICATION_CHANNELS } from "../../../lib/external/tables.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.settings.manage'] },
};
const bodySchema = z.object({
    communicationChannelId: z.string().uuid(),
    startPerDay: z.number().int().positive().optional(),
    targetPerDay: z.number().int().positive().optional(),
    profile: z.enum(['conservative', 'standard', 'custom']).optional(),
    customRate: z.number().positive().optional(),
    bounceBrake: z.number().positive().optional(),
    spamBrake: z.number().positive().optional(),
    prioritizeEngaged: z.boolean().optional(),
});
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    let channels: Array<{
        id: string;
        label: string;
    }> = [];
    try {
        const rows = await em.execute<Array<{
            id: string;
            provider_key: string;
            external_identifier: string | null;
        }>>(`select id, provider_key, external_identifier from ${COMMUNICATION_CHANNELS}
        where tenant_id = ? and organization_id = ? limit 50`, [scope.tenantId, scope.organizationId]);
        channels = rows.map((row) => ({ id: row.id, label: `${row.provider_key}${row.external_identifier ? ` · ${row.external_identifier}` : ''}` }));
    }
    catch {
        channels = [];
    }
    return NextResponse.json({ ...(await warmupDashboard(em, scope, new Date())), channels });
}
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
    const scope = { tenantId: auth.tenantId, organizationId };
    const plan = await createWarmupDraft(em, scope, {
        ...parsed.data,
        channelLabel: parsed.data.communicationChannelId,
    });
    return NextResponse.json({ id: plan.id, status: plan.status });
}
