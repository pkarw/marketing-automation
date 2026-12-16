import { NextResponse } from "next/server";
import { MarketingCampaign, MarketingCampaignRevision, MarketingCampaignRun, MarketingCampaignTrigger, } from "../../../../data/entities.js";
import { emitMarketingAutomationEvent } from "../../../../events.js";
import { extractOptimisticLockDate, resolveMarketingRouteContext } from "../../../../lib/scope.js";
import { saveGraphSchema, validateCampaignGraph } from "../../../../lib/validators.js";
export const metadata = {
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export async function PUT(req: Request, context: {
    params: Promise<{
        id: string;
    }>;
}) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { auth, em, scope, dispose } = resolved.ctx;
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
        // Optimistic locking guard: reject stale concurrent edits with canonical 409.
        const expectedUpdatedAt = extractOptimisticLockDate(req);
        if (expectedUpdatedAt && Math.abs(campaign.updatedAt.getTime() - expectedUpdatedAt.getTime()) > 1000) {
            return NextResponse.json({
                error: 'marketing_automation.errors.conflict',
                currentUpdatedAt: campaign.updatedAt.toISOString(),
            }, { status: 409 });
        }
        let rawBody: unknown;
        try {
            rawBody = await req.json();
        }
        catch {
            return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
        }
        const parsed = saveGraphSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 400 });
        }
        const issues = validateCampaignGraph({
            triggers: parsed.data.triggers,
            steps: parsed.data.definition.steps,
            reentryPolicy: parsed.data.definition.reentryPolicy,
            reentryCooldownDays: parsed.data.definition.reentryCooldownDays,
        });
        if (issues.length > 0) {
            return NextResponse.json({ error: 'Invalid campaign graph', issues }, { status: 400 });
        }
        const now = new Date();
        campaign.name = parsed.data.name;
        campaign.description = parsed.data.description ?? null;
        campaign.definition = parsed.data.definition as unknown as Record<string, unknown>;
        campaign.updatedAt = now;
        const existingTriggers = await em.find(MarketingCampaignTrigger, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId: campaign.id,
        });
        for (const existing of existingTriggers)
            em.remove(existing);
        for (const trigger of parsed.data.triggers) {
            em.persist(em.create(MarketingCampaignTrigger, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                campaignId: campaign.id,
                kind: trigger.kind,
                eventId: trigger.kind === 'event' ? trigger.eventId : null,
                scheduleValue: trigger.kind === 'schedule' ? trigger.scheduleValue : null,
                sweepSource: trigger.kind === 'schedule' ? trigger.sweepSource : null,
                sweepParams: trigger.kind === 'schedule' ? (trigger.sweepParams ?? null) : null,
                reentryAfterDays: trigger.reentryAfterDays ?? null,
                createdAt: now,
                updatedAt: now,
            }));
        }
        const latestRev = await em.findOne(MarketingCampaignRevision, { tenantId: scope.tenantId, organizationId: scope.organizationId, campaignId: campaign.id }, { orderBy: { version: 'DESC' } });
        const nextVersion = (latestRev?.version ?? 0) + 1;
        em.persist(em.create(MarketingCampaignRevision, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId: campaign.id,
            version: nextVersion,
            name: campaign.name,
            definition: campaign.definition,
            triggers: parsed.data.triggers,
            actorId: auth.sub,
            note: parsed.data.note ?? 'Graph saved',
            createdAt: now,
        }));
        await em.flush();
        const waitingRuns = await em.count(MarketingCampaignRun, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId: campaign.id,
            status: 'waiting',
        });
        await emitMarketingAutomationEvent('marketing_automation.campaign.updated', {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId: campaign.id,
            version: nextVersion,
        }).catch(() => undefined);
        return NextResponse.json({
            id: campaign.id,
            version: nextVersion,
            waitingRuns,
            updatedAt: campaign.updatedAt.toISOString(),
        });
    }
    finally {
        await dispose();
    }
}
