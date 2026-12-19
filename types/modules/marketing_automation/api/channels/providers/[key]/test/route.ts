import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { requireMarketingScope, salesChannelFrom } from "../../../../../lib/integrations/scope.js";
import { sendProviderTest, testChannelProvider } from "../../../../../lib/integrations/providers.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const bodySchema = z.object({
    mode: z.enum(['health', 'send']).default('health'),
    to: z.string().max(200).optional(),
});
function readKey(req: Request): string {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 2] ?? '';
}
export async function POST(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const key = readKey(req);
    if (parsed.data.mode === 'send') {
        const to = parsed.data.to?.trim();
        if (!to)
            return NextResponse.json({ error: 'Recipient required' }, { status: 400 });
        return NextResponse.json(await sendProviderTest(em, ctx.scope, key, to, salesChannelFrom(req)));
    }
    return NextResponse.json(await testChannelProvider(em, ctx.scope, key, salesChannelFrom(req)));
}
