import { NextResponse } from "next/server";
import { MarketingCampaign } from "../../../../data/entities.js";
import { buildCampaignAnalytics } from "../../../../lib/analytics.js";
import { resolveMarketingRouteContext } from "../../../../lib/scope.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view'] },
};
export async function GET(req: Request, context: {
    params: Promise<{
        id: string;
    }>;
}) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { em, scope, dispose } = resolved.ctx;
    try {
        const { id } = await context.params;
        const campaign = await em.findOne(MarketingCampaign, {
            id,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            deletedAt: null,
        });
        if (!campaign) {
            return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
        }
        const url = new URL(req.url);
        const rawDays = Number.parseInt(url.searchParams.get('windowDays') ?? '30', 10);
        const windowDays = Number.isFinite(rawDays) && rawDays >= 1 && rawDays <= 365 ? rawDays : 30;
        const report = await buildCampaignAnalytics(em, scope, campaign.id, windowDays);
        return NextResponse.json(report);
    }
    finally {
        await dispose();
    }
}
