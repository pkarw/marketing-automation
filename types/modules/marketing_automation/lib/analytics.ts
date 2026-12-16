import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingCampaign, MarketingCampaignRun, MarketingCustomerScoreEntry, MarketingMessageSend, MarketingMessageSendEvent, MarketingScoreRule, MarketingSurveyPrompt, } from "../data/entities.js";
import { emitMarketingAutomationEvent } from "../events.js";
import { isErasedSubject } from "./consent.js";
import { computeNpsSummary, pickSplitWinner, type SplitLaneMetric, type SplitWinnerResult } from "./engine/analytics-math.js";
import { matchesAudience } from "./engine/audience.js";
import type { ConditionExpression } from "./engine/types.js";
import type { MarketingScope } from "./scope.js";
import { buildSubjectDocument } from "./subject-document.js";
import { loadSubjectScore } from "./tiers.js";
export type CampaignAnalyticsReport = {
    campaignId: string;
    windowDays: number;
    funnel: {
        runsStarted: number;
        runsCompleted: number;
        runsWaiting: number;
        runsDead: number;
        messagesSent: number;
        messagesSuppressed: number;
        uniqueOpens: number;
        uniqueClicks: number;
    };
    dailySeries: Array<{
        day: string;
        sent: number;
        opened: number;
        clicked: number;
    }>;
    topLinks: Array<{
        url: string;
        clicks: number;
        uniqueRuns: number;
    }>;
    nps: {
        responses: number;
        promoters: number;
        passives: number;
        detractors: number;
        nps: number | null;
    };
    splitResults: Array<{
        stepId: string;
        lanes: SplitLaneMetric[];
        winner: SplitWinnerResult;
    }>;
};
export async function buildCampaignAnalytics(em: EntityManager, scope: MarketingScope, campaignId: string, windowDays = 30): Promise<CampaignAnalyticsReport> {
    const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);
    const [runs, sends, events, prompts] = await Promise.all([
        em.find(MarketingCampaignRun, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId,
            startedAt: { $gte: since },
        }),
        em.find(MarketingMessageSend, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId,
            sentAt: { $gte: since },
        }),
        em.find(MarketingMessageSendEvent, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId,
            occurredAt: { $gte: since },
        }),
        em.find(MarketingSurveyPrompt, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId,
            askedAt: { $gte: since },
        }),
    ]);
    const uniqueOpenRuns = new Set<string>();
    const uniqueClickRuns = new Set<string>();
    const linkMap = new Map<string, {
        clicks: number;
        runs: Set<string>;
    }>();
    for (const event of events) {
        if (event.type === 'opened')
            uniqueOpenRuns.add(event.runId);
        if (event.type === 'clicked') {
            uniqueClickRuns.add(event.runId);
            if (event.linkUrl) {
                const entry = linkMap.get(event.linkUrl) ?? { clicks: 0, runs: new Set<string>() };
                entry.clicks += 1;
                entry.runs.add(event.runId);
                linkMap.set(event.linkUrl, entry);
            }
        }
    }
    // Generate contiguous UTC daily series so empty days are preserved explicitly.
    const dayBuckets = new Map<string, {
        sent: number;
        opened: number;
        clicked: number;
    }>();
    for (let i = windowDays - 1; i >= 0; i -= 1) {
        const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
        const dayKey = d.toISOString().slice(0, 10);
        dayBuckets.set(dayKey, { sent: 0, opened: 0, clicked: 0 });
    }
    for (const send of sends) {
        if (send.status !== 'sent')
            continue;
        const key = send.sentAt.toISOString().slice(0, 10);
        const bucket = dayBuckets.get(key);
        if (bucket)
            bucket.sent += 1;
    }
    for (const event of events) {
        const key = event.occurredAt.toISOString().slice(0, 10);
        const bucket = dayBuckets.get(key);
        if (!bucket)
            continue;
        if (event.type === 'opened')
            bucket.opened += 1;
        if (event.type === 'clicked')
            bucket.clicked += 1;
    }
    // A/B split variant aggregation per recorded run variantChoices
    const splitMap = new Map<string, Map<string, {
        recipients: number;
        opens: Set<string>;
        clicks: Set<string>;
    }>>();
    for (const run of runs) {
        if (!run.variantChoices)
            continue;
        for (const [stepId, variantKey] of Object.entries(run.variantChoices)) {
            const lanes = splitMap.get(stepId) ?? new Map();
            const lane = lanes.get(variantKey) ?? { recipients: 0, opens: new Set<string>(), clicks: new Set<string>() };
            lane.recipients += 1;
            if (uniqueOpenRuns.has(run.id))
                lane.opens.add(run.id);
            if (uniqueClickRuns.has(run.id))
                lane.clicks.add(run.id);
            lanes.set(variantKey, lane);
            splitMap.set(stepId, lanes);
        }
    }
    const splitResults = Array.from(splitMap.entries()).map(([stepId, laneMap]) => {
        const lanes: SplitLaneMetric[] = Array.from(laneMap.entries()).map(([variantKey, stats]) => ({
            variantKey,
            recipients: stats.recipients,
            uniqueOpens: stats.opens.size,
            uniqueClicks: stats.clicks.size,
        }));
        return {
            stepId,
            lanes,
            winner: pickSplitWinner(lanes, { metric: 'clicks' }),
        };
    });
    const npsScores = prompts.map((p) => p.score).filter((s): s is number => typeof s === 'number');
    return {
        campaignId,
        windowDays,
        funnel: {
            runsStarted: runs.length,
            runsCompleted: runs.filter((r) => r.status === 'completed').length,
            runsWaiting: runs.filter((r) => r.status === 'waiting').length,
            runsDead: runs.filter((r) => r.status === 'dead').length,
            messagesSent: sends.filter((s) => s.status === 'sent').length,
            messagesSuppressed: sends.filter((s) => s.status === 'suppressed').length,
            uniqueOpens: uniqueOpenRuns.size,
            uniqueClicks: uniqueClickRuns.size,
        },
        dailySeries: Array.from(dayBuckets.entries()).map(([day, values]) => ({ day, ...values })),
        topLinks: Array.from(linkMap.entries())
            .map(([url, entry]) => ({ url, clicks: entry.clicks, uniqueRuns: entry.runs.size }))
            .sort((a, b) => b.clicks - a.clicks)
            .slice(0, 20),
        nps: computeNpsSummary(npsScores),
        splitResults,
    };
}
/**
 * Re-evaluates all enabled score rules for a single subject.
 * Spec invariants:
 * - Refuses erased subjects (throws `SUBJECT_ERASED` -> 409)
 * - Blanks `score` and `segments` on the evaluated document to guarantee zero feedback loops
 * - Writes only the delta as an idempotent `rule_sequence` ledger entry
 */
export async function rescoreSubject(em: EntityManager, scope: MarketingScope, subjectEntityId: string): Promise<{
    previousPoints: number;
    newPoints: number;
    delta: number;
    matchedRules: string[];
}> {
    if (await isErasedSubject(em, scope, subjectEntityId)) {
        const err = new Error('marketing_automation.errors.subjectErased');
        (err as {
            code?: string;
        }).code = 'SUBJECT_ERASED';
        throw err;
    }
    const [rules, profile, currentScore, existingRuleEntries] = await Promise.all([
        em.find(MarketingScoreRule, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            isEnabled: true,
            deletedAt: null,
        }),
        buildSubjectDocument(em, scope, subjectEntityId, {}, { includeSegments: false }),
        loadSubjectScore(em, scope, subjectEntityId),
        em.find(MarketingCustomerScoreEntry, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            subjectEntityId,
            source: 'rule',
        }),
    ]);
    const safeDoc = {
        ...profile.document,
        score: { points: 0, tier: null, tierRank: -1 },
        segments: [],
    };
    let targetRulePoints = 0;
    const matchedRules: string[] = [];
    for (const rule of rules) {
        if (matchesAudience((rule.expression ?? null) as ConditionExpression | null, safeDoc)) {
            targetRulePoints += rule.points;
            matchedRules.push(rule.name);
        }
    }
    const currentRulePoints = existingRuleEntries.reduce((sum, entry) => sum + entry.points, 0);
    const delta = targetRulePoints - currentRulePoints;
    if (delta !== 0) {
        const now = new Date();
        const entry = em.create(MarketingCustomerScoreEntry, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            subjectEntityId,
            points: delta,
            reason: matchedRules.length > 0 ? matchedRules.join(', ') : 'Score rules cleared',
            source: 'rule',
            ruleSequence: existingRuleEntries.length + 1,
            occurredAt: now,
            createdAt: now,
        });
        await em.persist(entry).flush();
        await emitMarketingAutomationEvent('marketing_automation.score.changed', {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            subjectEntityId,
            previousPoints: currentScore.points,
            newPoints: currentScore.points + delta,
            delta,
            source: 'rule',
        }).catch(() => undefined);
    }
    return {
        previousPoints: currentScore.points,
        newPoints: currentScore.points + delta,
        delta,
        matchedRules,
    };
}
export async function getModuleOverviewStats(em: EntityManager, scope: MarketingScope): Promise<{
    totalCampaigns: number;
    activeCampaigns: number;
    totalRuns: number;
    waitingRuns: number;
    messagesSent: number;
    unsubscribedContacts: number;
}> {
    const [totalCampaigns, activeCampaigns, totalRuns, waitingRuns, messagesSent, unsubscribedContacts] = await Promise.all([
        em.count(MarketingCampaign, { tenantId: scope.tenantId, organizationId: scope.organizationId, deletedAt: null }),
        em.count(MarketingCampaign, { tenantId: scope.tenantId, organizationId: scope.organizationId, isEnabled: true, deletedAt: null }),
        em.count(MarketingCampaignRun, { tenantId: scope.tenantId, organizationId: scope.organizationId }),
        em.count(MarketingCampaignRun, { tenantId: scope.tenantId, organizationId: scope.organizationId, status: 'waiting' }),
        em.count(MarketingMessageSend, { tenantId: scope.tenantId, organizationId: scope.organizationId, status: 'sent' }),
        em.getConnection().execute(`select count(*)::int as c from marketing_consents where tenant_id = ? and organization_id = ? and state = 'unsubscribed'`, [scope.tenantId, scope.organizationId]).then((rows) => Number((rows as Array<{
            c?: number;
        }>)[0]?.c ?? 0)),
    ]);
    return { totalCampaigns, activeCampaigns, totalRuns, waitingRuns, messagesSent, unsubscribedContacts };
}
