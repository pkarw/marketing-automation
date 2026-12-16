import { NextResponse } from "next/server";
import { MarketingCampaign } from "../../../../data/entities.js";
import { emitMarketingAutomationEvent } from "../../../../events.js";
import { resolveMarketingRouteContext } from "../../../../lib/scope.js";
import { toggleEnabledSchema } from "../../../../lib/validators.js";
export const metadata = {
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.publish'] },
};
export async function PUT(req: Request, context: {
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
        const parsed = toggleEnabledSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
            return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 400 });
        }
        campaign.isEnabled = parsed.data.isEnabled;
        campaign.updatedAt = new Date();
        await em.flush();
        await emitMarketingAutomationEvent(campaign.isEnabled ? 'marketing_automation.campaign.enabled' : 'marketing_automation.campaign.disabled', {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId: campaign.id,
        }).catch(() => undefined);
        return NextResponse.json({
            id: campaign.id,
            isEnabled: campaign.isEnabled,
            updatedAt: campaign.updatedAt.toISOString(),
        });
    }
    finally {
        await dispose();
    }
}
