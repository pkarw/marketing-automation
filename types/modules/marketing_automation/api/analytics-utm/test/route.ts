import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { requireMarketingScope, salesChannelFrom } from "../../../lib/integrations/scope.js";
import { testAnalyticsBridge } from "../../../lib/integrations/analytics.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const bodySchema = z.object({ bridge: z.enum(['ga4', 'posthog']) });
export async function POST(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    return NextResponse.json(await testAnalyticsBridge(em, ctx.scope, parsed.data.bridge, salesChannelFrom(req)));
}
