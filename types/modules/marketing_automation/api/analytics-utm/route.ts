import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { requireMarketingScope, salesChannelFrom } from "../../lib/integrations/scope.js";
import { disconnectAnalyticsBridge, loadAnalyticsConfig, saveAnalyticsConfig } from "../../lib/integrations/analytics.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.view'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.integrations.manage'] },
};
const putSchema = z.object({
    utmEnabled: z.boolean().optional(),
    preserveManualUtm: z.boolean().optional(),
    channels: z.record(z.string(), z.boolean()).optional(),
    template: z.object({
        source: z.string().max(80),
        medium: z.string().max(80),
        campaign: z.string().max(120),
        content: z.string().max(80).optional(),
        term: z.string().max(80).optional(),
    }).optional(),
    ga4Enabled: z.boolean().optional(),
    ga4MeasurementId: z.string().max(40).optional(),
    ga4ApiSecret: z.string().max(200).optional(),
    posthogEnabled: z.boolean().optional(),
    posthogApiKey: z.string().max(200).optional(),
    posthogRegion: z.enum(['eu', 'us', 'self']).optional(),
    posthogHost: z.string().max(300).optional(),
    events: z.record(z.string(), z.boolean()).optional(),
    disconnect: z.enum(['ga4', 'posthog']).optional(),
});
export async function GET(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    return NextResponse.json(await loadAnalyticsConfig(em, ctx.scope, salesChannelFrom(req)));
}
export async function PUT(req: Request) {
    const ctx = await requireMarketingScope(req);
    if ('error' in ctx)
        return ctx.error;
    const parsed = putSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const salesChannelId = salesChannelFrom(req);
    if (parsed.data.disconnect) {
        await disconnectAnalyticsBridge(em, ctx.scope, parsed.data.disconnect, salesChannelId);
        return NextResponse.json(await loadAnalyticsConfig(em, ctx.scope, salesChannelId));
    }
    return NextResponse.json(await saveAnalyticsConfig(em, ctx.scope, { ...parsed.data, salesChannelId }));
}
