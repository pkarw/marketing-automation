import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { requireMarketingScope, salesChannelFrom } from "../../../lib/integrations/scope.js";
import { disconnectChannelProvider, listChannelProviders, saveChannelProvider } from "../../../lib/integrations/providers.js";
import { isChannelProvider } from "../../../lib/integrations/catalog.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
    PATCH: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const saveSchema = z.object({
    providerKey: z.string(),
    senderConfig: z.record(z.string(), z.unknown()).optional(),
    apiKey: z.string().min(1).max(500).optional(),
    webhookSecret: z.string().min(1).max(500).optional(),
    smtpPassword: z.string().min(1).max(500).optional(),
    isDefault: z.boolean().optional(),
    status: z.enum(['disconnected', 'connected', 'error']).optional(),
    action: z.enum(['connect', 'disconnect', 'save']).optional(),
});
export async function GET(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const providers = await listChannelProviders(em, ctx.scope, salesChannelFrom(req));
    return NextResponse.json({ providers });
}
export async function POST(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const parsed = saveSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || !isChannelProvider(parsed.data.providerKey)) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const salesChannelId = salesChannelFrom(req);
    if (parsed.data.action === 'disconnect') {
        await disconnectChannelProvider(em, ctx.scope, parsed.data.providerKey, salesChannelId);
        return NextResponse.json({ ok: true });
    }
    const saved = await saveChannelProvider(em, ctx.scope, {
        ...parsed.data,
        salesChannelId,
        status: parsed.data.action === 'connect' ? 'connected' : parsed.data.status,
    });
    return NextResponse.json({ provider: saved });
}
export async function PATCH(req: Request) {
    return POST(req);
}
