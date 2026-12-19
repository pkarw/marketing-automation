import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { requireMarketingScope } from "../../../lib/integrations/scope.js";
import { connectEcosystemConnector, disconnectEcosystemConnector, listEcosystemConnectors, setConnectorPaused, } from "../../../lib/integrations/ecosystem.js";
import { isEcosystemConnector } from "../../../lib/integrations/catalog.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const bodySchema = z.object({
    action: z.enum(['connect', 'disconnect', 'pause', 'activate']),
    connectorType: z.string(),
    id: z.string().uuid().optional(),
    webhookUrl: z.string().url().optional(),
    botToken: z.string().max(500).optional(),
    hmacSecret: z.string().max(500).optional(),
    channelName: z.string().max(120).optional(),
    events: z.array(z.string()).max(20).optional(),
    mode: z.string().max(40).optional(),
});
export async function GET(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    return NextResponse.json(await listEcosystemConnectors(em, ctx.scope));
}
export async function POST(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || !isEcosystemConnector(parsed.data.connectorType)) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    try {
        if (parsed.data.action === 'disconnect') {
            await disconnectEcosystemConnector(em, ctx.scope, parsed.data.connectorType);
            return NextResponse.json({ ok: true });
        }
        if (parsed.data.action === 'pause' || parsed.data.action === 'activate') {
            if (!parsed.data.id)
                return NextResponse.json({ error: 'Missing connector' }, { status: 400 });
            await setConnectorPaused(em, ctx.scope, parsed.data.id, parsed.data.action === 'pause');
            return NextResponse.json({ ok: true });
        }
        const result = await connectEcosystemConnector(em, ctx.scope, {
            connectorType: parsed.data.connectorType,
            webhookUrl: parsed.data.webhookUrl,
            botToken: parsed.data.botToken,
            hmacSecret: parsed.data.hmacSecret,
            channelName: parsed.data.channelName,
            events: parsed.data.events,
            mode: parsed.data.mode,
        });
        return NextResponse.json(result);
    }
    catch (error) {
        return NextResponse.json({ error: error instanceof Error ? error.message : 'connect_failed' }, { status: 400 });
    }
}
