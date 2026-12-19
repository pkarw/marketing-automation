import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { requireMarketingScope, salesChannelFrom } from "../../lib/integrations/scope.js";
import { runDnsCheckForProvider } from "../../lib/integrations/providers.js";
import { isEmailProvider } from "../../lib/integrations/catalog.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.view'] },
};
const bodySchema = z.object({
    domain: z.string().trim().min(3).max(253),
    provider: z.string(),
});
export async function POST(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success || !isEmailProvider(parsed.data.provider)) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const result = await runDnsCheckForProvider(em, ctx.scope, parsed.data.provider, parsed.data.domain, salesChannelFrom(req));
    return NextResponse.json(result);
}
