import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { upsertAdSyncConnection } from "../../../lib/ad-sync.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.ads.manage'] },
};
const bodySchema = z.object({
    platform: z.enum(['meta', 'google', 'linkedin', 'webhook']),
    action: z.enum(['connect', 'disconnect', 'refresh']),
    accountLabel: z.string().max(120).optional(),
    webhookUrl: z.string().url().refine((value) => value.startsWith('https://'), { message: 'https required' }).optional(),
    webhookSecret: z.string().min(1).max(200).optional(),
});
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
    if (parsed.data.platform === 'webhook' && parsed.data.action === 'connect') {
        if (!parsed.data.webhookUrl?.startsWith('https://') || !parsed.data.webhookSecret) {
            return NextResponse.json({ error: 'Webhook URL must use https:// and a secret is required', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
        }
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const status = parsed.data.action === 'disconnect' ? 'disconnected' : 'connected';
    const row = await upsertAdSyncConnection(em, { tenantId: auth.tenantId, organizationId }, {
        platform: parsed.data.platform,
        status,
        accountLabel: parsed.data.accountLabel ?? (parsed.data.platform === 'webhook' ? 'Signed webhook' : `${parsed.data.platform} ads`),
        webhookUrl: parsed.data.webhookUrl ?? null,
        webhookSecret: parsed.data.webhookSecret ?? null,
        lastError: null,
    });
    return NextResponse.json({ platform: row.platform, status: row.status });
}
