import { NextResponse } from "next/server";
import { MarketingCampaign, MarketingCampaignRevision, MarketingCampaignRun, MarketingCampaignTrigger, } from "../../../data/entities.js";
import { emitMarketingAutomationEvent } from "../../../events.js";
import { resolveMarketingRouteContext } from "../../../lib/scope.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    DELETE: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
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
        const [triggers, revisions, waitingRuns] = await Promise.all([
            em.find(MarketingCampaignTrigger, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
            }),
            em.find(MarketingCampaignRevision, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
            }, { orderBy: { version: 'DESC' }, limit: 20 }),
            em.count(MarketingCampaignRun, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
                status: 'waiting',
            }),
        ]);
        return NextResponse.json({
            id: campaign.id,
            name: campaign.name,
            description: campaign.description,
            isEnabled: campaign.isEnabled,
            breakerTrippedAt: campaign.breakerTrippedAt?.toISOString() ?? null,
            definition: campaign.definition,
            triggers: triggers.map((t) => ({
                id: t.id,
                kind: t.kind,
                eventId: t.eventId,
                scheduleValue: t.scheduleValue,
                sweepSource: t.sweepSource,
                sweepParams: t.sweepParams,
                reentryAfterDays: t.reentryAfterDays,
            })),
            waitingRuns,
            revisions: revisions.map((r) => ({
                id: r.id,
                version: r.version,
                name: r.name,
                note: r.note,
                actorId: r.actorId,
                createdAt: r.createdAt.toISOString(),
            })),
            createdAt: campaign.createdAt.toISOString(),
            updatedAt: campaign.updatedAt.toISOString(),
        });
    }
    finally {
        await dispose();
    }
}
export async function DELETE(req: Request, context: {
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
        const now = new Date();
        campaign.isEnabled = false;
        campaign.deletedAt = now;
        campaign.updatedAt = now;
        await em.flush();
        await emitMarketingAutomationEvent('marketing_automation.campaign.deleted', {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId: campaign.id,
        }).catch(() => undefined);
        return NextResponse.json({ ok: true, id: campaign.id });
    }
    finally {
        await dispose();
    }
}
