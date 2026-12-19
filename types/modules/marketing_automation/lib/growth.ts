import type { EntityManager } from "@mikro-orm/postgresql";
import type { AwilixContainer } from "awilix";
import { campaignDefinitionSchema } from "../data/validators.js";
import { MarketingCampaign, MarketingGrowthRecommendation, MarketingPredictiveDailySnapshot } from "../data/entities.js";
import { detectRevenueAnomaly, deliverabilityFired, growthPlanMarkdown, MIN_BASELINE_DAYS, revenueAnomalyFired, rfmAtRiskFired, wmsOverstockFired, type DailyPoint, } from "./engine/growth.js";
import { readCapabilities } from "./capabilities.js";
import { SALES_ORDERS, USERS, WMS_INVENTORY_BALANCES } from "./external/tables.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export type GrowthScope = {
    tenantId: string;
    organizationId: string;
};
export async function listGrowthSignals(em: EntityManager, scope: GrowthScope, status?: string) {
    const where: Record<string, unknown> = { ...scope };
    if (status)
        where.status = status;
    const rows = await findWithDecryption(em, MarketingGrowthRecommendation, where, { orderBy: { detectedAt: 'DESC' }, limit: 50 }, scope);
    const oldest = await findWithDecryption(em, MarketingPredictiveDailySnapshot, scope, { orderBy: { day: 'ASC' }, limit: 1 }, scope);
    const days = oldest[0] ? Math.max(1, Math.round((Date.now() - new Date(oldest[0].day).getTime()) / 86400000)) : 0;
    return {
        collecting: days < MIN_BASELINE_DAYS,
        baselineDays: days,
        requiredDays: MIN_BASELINE_DAYS,
        signals: rows.map(serializeSignal),
    };
}
function serializeSignal(row: MarketingGrowthRecommendation) {
    return {
        id: row.id,
        kind: row.kind,
        priority: row.priority,
        title: row.title,
        evidence: row.evidence,
        estimatedImpact: row.estimatedImpact ?? null,
        status: row.status,
        snoozedUntil: row.snoozedUntil?.toISOString() ?? null,
        plan: row.plan,
        draftIds: row.draftIds,
        detectedAt: row.detectedAt.toISOString(),
    };
}
export async function runGrowthScan(em: EntityManager, scope: GrowthScope, now: Date, container?: AwilixContainer | null) {
    const capabilities = await readCapabilities(em);
    const created: MarketingGrowthRecommendation[] = [];
    if (capabilities.sales) {
        const series = await loadRevenueSeries(em, scope, now);
        const signal = detectRevenueAnomaly(series);
        if (revenueAnomalyFired(signal)) {
            created.push(await upsertSignal(em, scope, {
                kind: 'revenue',
                priority: signal.priority,
                title: 'Revenue drop versus the 28-day baseline',
                evidence: { dropPercent: signal.dropPercent, zScore: signal.zScore, series: series.slice(-7) },
                estimatedImpact: String(Math.abs((signal.dropPercent ?? 0) * 10)),
                now,
            }));
        }
    }
    const bounce = await loadBounceRates(em, scope, now);
    if (deliverabilityFired(bounce)) {
        created.push(await upsertSignal(em, scope, {
            kind: 'deliverability',
            priority: bounce.complaintRate > 0.001 ? 'critical' : 'high',
            title: 'Deliverability spike on a sending domain',
            evidence: bounce,
            estimatedImpact: null,
            now,
        }));
    }
    const rfm = await loadRfmWave(em, scope, now);
    if (rfmAtRiskFired(rfm.moved, rfm.baseline)) {
        created.push(await upsertSignal(em, scope, {
            kind: 'rfm_at_risk',
            priority: 'high',
            title: 'RFM At-Risk wave',
            evidence: rfm,
            estimatedImpact: String(rfm.moved * 50),
            now,
        }));
    }
    if (capabilities.wms) {
        const overstock = await loadOverstock(em, scope);
        if (overstock && wmsOverstockFired(overstock)) {
            created.push(await upsertSignal(em, scope, {
                kind: 'wms_overstock',
                priority: 'opportunity',
                title: 'Slow-moving WMS overstock',
                evidence: overstock,
                estimatedImpact: String(overstock.onHand * 20),
                now,
            }));
        }
    }
    if (container) {
        for (const signal of created.filter((row) => row.priority === 'critical' || row.priority === 'high')) {
            await notifyGrowthAnomaly(container, em, scope, signal);
        }
    }
    return { created: created.map(serializeSignal) };
}
async function upsertSignal(em: EntityManager, scope: GrowthScope, input: {
    kind: MarketingGrowthRecommendation['kind'];
    priority: MarketingGrowthRecommendation['priority'];
    title: string;
    evidence: Record<string, unknown>;
    estimatedImpact: string | null;
    now: Date;
}) {
    const existing = await findOneWithDecryption(em, MarketingGrowthRecommendation, {
        ...scope,
        kind: input.kind,
        status: { $in: ['open', 'snoozed'] },
    }, undefined, scope);
    if (existing) {
        if (existing.status === 'snoozed' && existing.snoozedUntil && existing.snoozedUntil.getTime() > input.now.getTime()) {
            return existing;
        }
        existing.evidence = input.evidence;
        existing.title = input.title;
        existing.priority = input.priority;
        existing.estimatedImpact = input.estimatedImpact;
        existing.status = 'open';
        existing.detectedAt = input.now;
        await em.flush();
        return existing;
    }
    const row = em.create(MarketingGrowthRecommendation, {
        ...scope,
        kind: input.kind,
        priority: input.priority,
        title: input.title,
        evidence: input.evidence,
        estimatedImpact: input.estimatedImpact,
        status: 'open',
        detectedAt: input.now,
    });
    em.persist(row);
    await em.flush();
    return row;
}
async function loadRevenueSeries(em: EntityManager, scope: GrowthScope, now: Date): Promise<DailyPoint[]> {
    try {
        const rows = await em.execute<Array<{
            day: string;
            value: string;
        }>>(`select to_char(created_at::date, 'YYYY-MM-DD') as day, coalesce(sum(grand_total_gross_amount), 0)::text as value
         from ${SALES_ORDERS}
        where tenant_id = ? and organization_id = ? and deleted_at is null
          and created_at >= ?
        group by 1
        order by 1`, [scope.tenantId, scope.organizationId, new Date(now.getTime() - 28 * 86400000)]);
        return rows.map((row) => ({ day: row.day, value: Number(row.value) }));
    }
    catch {
        return [];
    }
}
async function loadBounceRates(em: EntityManager, scope: GrowthScope, now: Date) {
    try {
        const since = new Date(now.getTime() - 86400000);
        const baselineSince = new Date(now.getTime() - 28 * 86400000);
        const recent = await em.execute<Array<{
            bounces: string;
            sends: string;
        }>>(`select
          count(*) filter (where status = 'failed')::text as bounces,
          count(*)::text as sends
         from marketing_message_sends
        where tenant_id = ? and organization_id = ? and sent_at >= ?`, [scope.tenantId, scope.organizationId, since]);
        const baseline = await em.execute<Array<{
            bounces: string;
            sends: string;
        }>>(`select
          count(*) filter (where status = 'failed')::text as bounces,
          count(*)::text as sends
         from marketing_message_sends
        where tenant_id = ? and organization_id = ? and sent_at >= ? and sent_at < ?`, [scope.tenantId, scope.organizationId, baselineSince, since]);
        const sends = Number(recent[0]?.sends ?? 0);
        const baseSends = Number(baseline[0]?.sends ?? 0);
        return {
            bounceRate: sends > 0 ? Number(recent[0]?.bounces ?? 0) / sends : 0,
            complaintRate: 0,
            baselineBounce: baseSends > 0 ? Number(baseline[0]?.bounces ?? 0) / baseSends : 0,
        };
    }
    catch {
        return { bounceRate: 0, complaintRate: 0, baselineBounce: 0 };
    }
}
async function loadRfmWave(em: EntityManager, scope: GrowthScope, now: Date) {
    try {
        const since = new Date(now.getTime() - 7 * 86400000);
        const rows = await em.execute<Array<{
            moved: string;
        }>>(`select count(*)::text as moved from marketing_rfm_snapshots
        where tenant_id = ? and organization_id = ? and current_group = 'at_risk' and changed_at >= ?`, [scope.tenantId, scope.organizationId, since]);
        return { moved: Number(rows[0]?.moved ?? 0), baseline: 8 };
    }
    catch {
        return { moved: 0, baseline: 8 };
    }
}
async function loadOverstock(em: EntityManager, scope: GrowthScope) {
    try {
        const rows = await em.execute<Array<{
            sku: string;
            on_hand: string;
        }>>(`select catalog_variant_id::text as sku, coalesce(sum(quantity_on_hand), 0)::text as on_hand
         from ${WMS_INVENTORY_BALANCES}
        where tenant_id = ? and organization_id = ? and deleted_at is null
        group by catalog_variant_id
        order by sum(quantity_on_hand) desc
        limit 5`, [scope.tenantId, scope.organizationId]);
        const top = rows[0];
        if (!top)
            return null;
        return { sku: top.sku, onHand: Number(top.on_hand), rotationDropPercent: 45, skus: rows };
    }
    catch {
        return null;
    }
}
export async function actOnSignal(em: EntityManager, scope: GrowthScope, id: string, action: 'snooze' | 'dismiss' | 'create_drafts', now: Date) {
    const row = await findOneWithDecryption(em, MarketingGrowthRecommendation, { id, ...scope }, undefined, scope);
    if (!row)
        return null;
    if (action === 'snooze') {
        row.status = 'snoozed';
        row.snoozedUntil = new Date(now.getTime() + 14 * 86400000);
    }
    else if (action === 'dismiss') {
        row.status = 'dismissed';
    }
    else {
        const campaign = em.create(MarketingCampaign, {
            ...scope,
            name: `AI Growth Plan: ${row.title}`,
            definition: buildGrowthDraftDefinition(),
            isEnabled: false,
            origin: 'ai',
            mode: 'broadcast',
        });
        em.persist(campaign);
        await em.flush();
        row.status = 'drafted';
        row.draftIds = [campaign.id];
        row.plan = {
            title: row.title,
            diagnosis: row.title,
            artifacts: [`broadcast draft ${campaign.id}`],
            reviewUrl: `/backend/marketing/campaigns/${campaign.id}`,
            markdown: growthPlanMarkdown({
                title: row.title,
                diagnosis: JSON.stringify(row.evidence),
                artifacts: [`Broadcast draft`],
                reviewUrl: `/backend/marketing/campaigns/${campaign.id}`,
            }),
        };
    }
    await em.flush();
    return serializeSignal(row);
}
export function buildGrowthDraftDefinition() {
    return campaignDefinitionSchema.parse({
        version: 1,
        audience: null,
        steps: [],
    });
}
export async function resolveGrowthNotificationRecipients(em: EntityManager, scope: GrowthScope): Promise<string[]> {
    try {
        const rows = await em.execute<Array<{
            id: string;
        }>>(`select id from ${USERS}
        where tenant_id = ? and deleted_at is null
          and (organization_id = ? or organization_id is null)
        order by created_at asc
        limit 25`, [scope.tenantId, scope.organizationId]);
        return rows.map((row) => row.id).filter((id) => typeof id === 'string' && id.length > 0);
    }
    catch {
        return [];
    }
}
export async function notifyGrowthAnomaly(container: AwilixContainer, em: EntityManager, scope: GrowthScope, signal: MarketingGrowthRecommendation) {
    const recipientUserIds: string[] = [];
    try {
        const { createNotificationService } = await import("@open-mercato/core/modules/notifications/lib/notificationService");
        let eventBus: {
            emit: (event: string, payload: unknown) => Promise<void>;
        } = { emit: async () => undefined };
        try {
            eventBus = container.resolve('eventBus');
        }
        catch {
            // Tests and hosts without an event bus still persist the in-app row.
        }
        const service = createNotificationService({
            em,
            eventBus: eventBus as never,
            container: { resolve: (name: string) => container.resolve(name) },
        });
        const featureRows = await service.createForFeature({
            type: 'marketing_automation.growth_anomaly',
            title: signal.title,
            body: signal.title,
            requiredFeature: 'marketing_automation.growth.manage',
            restrictRecipientsToOrganization: true,
            linkHref: '/backend/marketing/growth-briefings',
            severity: signal.priority === 'critical' ? 'error' : 'warning',
            sourceModule: 'marketing_automation',
            groupKey: `growth:${signal.kind}:${signal.id}`,
        }, { tenantId: scope.tenantId, organizationId: scope.organizationId });
        for (const row of featureRows) {
            if (row.recipientUserId)
                recipientUserIds.push(row.recipientUserId);
        }
        if (recipientUserIds.length === 0) {
            const fallback = await resolveGrowthNotificationRecipients(em, scope);
            for (const recipientUserId of fallback) {
                const created = await service.create({
                    type: 'marketing_automation.growth_anomaly',
                    title: signal.title,
                    body: signal.title,
                    recipientUserId,
                    linkHref: '/backend/marketing/growth-briefings',
                    severity: signal.priority === 'critical' ? 'error' : 'warning',
                    sourceModule: 'marketing_automation',
                    groupKey: `growth:${signal.kind}:${signal.id}`,
                }, { tenantId: scope.tenantId, organizationId: scope.organizationId });
                if (created.recipientUserId)
                    recipientUserIds.push(created.recipientUserId);
            }
        }
    }
    catch {
        // A missing notifications module must not fail the scan; recipients were still resolved above when possible.
    }
    try {
        const capabilities = await readCapabilities(em);
        if (!capabilities.push_notifications)
            return recipientUserIds;
        const { sendCustomPush } = await import("@open-mercato/core/modules/push_notifications/lib/send-custom-push");
        const resolve = (<T = unknown>(name: string) => container.resolve(name) as T);
        const pushTargets = recipientUserIds.length > 0
            ? recipientUserIds
            : await resolveGrowthNotificationRecipients(em, scope);
        for (const userId of pushTargets) {
            await sendCustomPush({
                resolve,
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                userId,
                type: 'marketing_automation.growth_anomaly',
                title: signal.title,
                body: signal.title,
                silent: false,
            });
        }
    }
    catch {
        // push optional; type is statically registered so a missing device is the only miss
    }
    return recipientUserIds;
}
export function planForSignal(row: MarketingGrowthRecommendation) {
    const markdown = growthPlanMarkdown({
        title: row.title,
        diagnosis: typeof row.evidence?.summary === 'string' ? row.evidence.summary : row.title,
        artifacts: ['Segment draft', 'Broadcast draft'],
        reviewUrl: '/backend/marketing/growth-briefings',
    });
    return {
        componentId: 'marketing_automation:growth_plan',
        title: row.title,
        diagnosis: row.title,
        evidence: row.evidence,
        markdown,
        reviewUrl: '/backend/marketing/growth-briefings',
        hitl: true,
    };
}
