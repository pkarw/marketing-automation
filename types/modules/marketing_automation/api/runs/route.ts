import { NextResponse } from "next/server";
import { MarketingCampaign, MarketingCampaignRun, MarketingDispatchDeadLetter } from "../../data/entities.js";
import { resolveMarketingRouteContext } from "../../lib/scope.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view'] },
};
export async function GET(req: Request) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { em, scope, dispose } = resolved.ctx;
    try {
        const url = new URL(req.url);
        const campaignId = url.searchParams.get('campaignId') || undefined;
        const status = url.searchParams.get('status') || undefined;
        const limit = Math.min(200, Math.max(1, Number.parseInt(url.searchParams.get('limit') ?? '50', 10) || 50));
        const [runs, deadLetters, campaigns] = await Promise.all([
            em.find(MarketingCampaignRun, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                ...(campaignId ? { campaignId } : {}),
                ...(status && status !== 'all' ? { status: status as MarketingCampaignRun['status'] } : {}),
            }, { orderBy: { startedAt: 'DESC' }, limit }),
            em.find(MarketingDispatchDeadLetter, { tenantId: scope.tenantId, organizationId: scope.organizationId }, { orderBy: { createdAt: 'DESC' }, limit: 25 }),
            em.find(MarketingCampaign, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                deletedAt: null,
            }),
        ]);
        const campaignNames = new Map(campaigns.map((c) => [c.id, c.name]));
        return NextResponse.json({
            items: runs.map((run) => ({
                id: run.id,
                campaignId: run.campaignId,
                campaignName: campaignNames.get(run.campaignId) ?? run.campaignId,
                subjectEntityId: run.subjectEntityId,
                triggerEventId: run.triggerEventId,
                status: run.status,
                currentStepIndex: run.currentStepIndex,
                currentStepId: run.currentStepId,
                attempts: run.attempts,
                lastError: run.lastError,
                resumeAt: run.resumeAt?.toISOString() ?? null,
                startedAt: run.startedAt.toISOString(),
                completedAt: run.completedAt?.toISOString() ?? null,
                stepLog: run.stepLog,
            })),
            deadLetters: deadLetters.map((dl) => ({
                id: dl.id,
                source: dl.source,
                eventId: dl.eventId,
                campaignId: dl.campaignId,
                error: dl.error,
                createdAt: dl.createdAt.toISOString(),
            })),
        });
    }
    finally {
        await dispose();
    }
}
