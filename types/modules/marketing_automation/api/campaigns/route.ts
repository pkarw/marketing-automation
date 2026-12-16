import { NextResponse } from "next/server";
import { MarketingCampaign, MarketingCampaignRun, MarketingCampaignTrigger } from "../../data/entities.js";
import { emitMarketingAutomationEvent } from "../../events.js";
import { getModuleOverviewStats } from "../../lib/analytics.js";
import { resolveMarketingRouteContext } from "../../lib/scope.js";
import { campaignCreateSchema, validateCampaignGraph } from "../../lib/validators.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export async function GET(req: Request) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { em, scope, dispose } = resolved.ctx;
    try {
        const url = new URL(req.url);
        const search = (url.searchParams.get('search') ?? '').trim().toLowerCase();
        const status = url.searchParams.get('status') ?? 'all';
        const [campaigns, triggers, overview] = await Promise.all([
            em.find(MarketingCampaign, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                deletedAt: null,
                ...(status === 'enabled' ? { isEnabled: true } : status === 'disabled' ? { isEnabled: false } : {}),
            }, { orderBy: { updatedAt: 'DESC' } }),
            em.find(MarketingCampaignTrigger, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
            }),
            getModuleOverviewStats(em, scope),
        ]);
        const runCountsRaw = (await em.getConnection().execute(`select campaign_id, count(*)::int as total_runs, count(*) filter (where status = 'waiting')::int as waiting_runs
       from marketing_campaign_runs
       where tenant_id = ? and organization_id = ?
       group by campaign_id`, [scope.tenantId, scope.organizationId])) as Array<{
            campaign_id: string;
            total_runs: number;
            waiting_runs: number;
        }>;
        const runCountMap = new Map(runCountsRaw.map((row) => [row.campaign_id, { total: Number(row.total_runs), waiting: Number(row.waiting_runs) }]));
        const triggerMap = new Map<string, MarketingCampaignTrigger[]>();
        for (const trigger of triggers) {
            const list = triggerMap.get(trigger.campaignId) ?? [];
            list.push(trigger);
            triggerMap.set(trigger.campaignId, list);
        }
        const filtered = search
            ? campaigns.filter((c) => c.name.toLowerCase().includes(search) ||
                (c.description ?? '').toLowerCase().includes(search))
            : campaigns;
        const items = filtered.map((campaign) => {
            const def = (campaign.definition ?? {}) as {
                steps?: unknown[];
            };
            const counts = runCountMap.get(campaign.id) ?? { total: 0, waiting: 0 };
            const campaignTriggers = triggerMap.get(campaign.id) ?? [];
            return {
                id: campaign.id,
                name: campaign.name,
                description: campaign.description,
                isEnabled: campaign.isEnabled,
                triggerCount: campaignTriggers.length,
                stepCount: Array.isArray(def.steps) ? def.steps.length : 0,
                totalRuns: counts.total,
                waitingRuns: counts.waiting,
                createdAt: campaign.createdAt.toISOString(),
                updatedAt: campaign.updatedAt.toISOString(),
            };
        });
        return NextResponse.json({ items, total: items.length, overview });
    }
    finally {
        await dispose();
    }
}
export async function POST(req: Request) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { em, scope, dispose } = resolved.ctx;
    try {
        let rawBody: unknown;
        try {
            rawBody = await req.json();
        }
        catch {
            return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
        }
        const parsed = campaignCreateSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 400 });
        }
        const definition = parsed.data.definition ?? {
            audience: null,
            steps: [],
            reentryPolicy: 'once' as const,
            reentryCooldownDays: null,
        };
        const graphIssues = validateCampaignGraph({
            triggers: parsed.data.triggers,
            steps: definition.steps,
            reentryPolicy: definition.reentryPolicy,
            reentryCooldownDays: definition.reentryCooldownDays,
        });
        if (graphIssues.length > 0) {
            return NextResponse.json({ error: 'Invalid campaign graph', issues: graphIssues }, { status: 400 });
        }
        const now = new Date();
        const campaign = em.create(MarketingCampaign, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            name: parsed.data.name,
            description: parsed.data.description ?? null,
            isEnabled: false,
            definition: definition as unknown as Record<string, unknown>,
            createdAt: now,
            updatedAt: now,
        });
        em.persist(campaign);
        await em.flush();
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
        await em.flush();
        await emitMarketingAutomationEvent('marketing_automation.campaign.created', {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId: campaign.id,
            name: campaign.name,
        }).catch(() => undefined);
        return NextResponse.json({
            id: campaign.id,
            name: campaign.name,
            description: campaign.description,
            isEnabled: campaign.isEnabled,
            definition: campaign.definition,
            updatedAt: campaign.updatedAt.toISOString(),
        }, { status: 201 });
    }
    finally {
        await dispose();
    }
}
