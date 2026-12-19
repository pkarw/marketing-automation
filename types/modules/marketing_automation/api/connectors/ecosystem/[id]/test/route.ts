import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { requireMarketingScope } from "../../../../../lib/integrations/scope.js";
import { sendEcosystemTest } from "../../../../../lib/integrations/ecosystem.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
function readId(req: Request): string {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.length - 2] ?? '';
}
export async function POST(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    try {
        return NextResponse.json(await sendEcosystemTest(em, ctx.scope, readId(req)));
    }
    catch (error) {
        return NextResponse.json({ error: error instanceof Error ? error.message : 'test_failed' }, { status: 400 });
    }
}
