import { NextResponse } from "next/server";
import { z } from "zod";
import { requireMarketingScope } from "../../../lib/integrations/scope.js";
import { listRegisteredChannelProviders } from "../../../lib/sdk/registry.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.extensions.view'] },
};
const bodySchema = z.object({ extensionId: z.string().min(1) });
export async function POST(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    const channel = listRegisteredChannelProviders().find((item) => item.key === parsed.data.extensionId);
    if (!channel)
        return NextResponse.json({ ok: true, detail: 'dry_run' });
    const started = Date.now();
    const result = await channel.healthCheck();
    return NextResponse.json({ ...result, durationMs: Date.now() - started });
}
