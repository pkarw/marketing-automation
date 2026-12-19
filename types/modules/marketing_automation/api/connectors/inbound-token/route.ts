import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { requireMarketingScope } from "../../../lib/integrations/scope.js";
import { generateInboundToken, revokeInboundToken } from "../../../lib/integrations/ecosystem.js";
import { isEcosystemConnector } from "../../../lib/integrations/catalog.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const bodySchema = z.object({
    connectorType: z.enum(['n8n', 'make', 'zapier']),
    action: z.enum(['generate', 'revoke']).default('generate'),
});
export async function POST(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || !isEcosystemConnector(parsed.data.connectorType)) {
        return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    if (parsed.data.action === 'revoke') {
        await revokeInboundToken(em, ctx.scope, parsed.data.connectorType);
        return NextResponse.json({ ok: true, inboundConfigured: false });
    }
    const generated = await generateInboundToken(em, ctx.scope, parsed.data.connectorType);
    const origin = new URL(req.url).origin;
    return NextResponse.json({
        url: `${origin}/api/marketing_automation/connectors/inbound?token=${encodeURIComponent(generated.token)}`,
        tokenOnce: generated.token,
        mask: generated.mask,
    });
}
