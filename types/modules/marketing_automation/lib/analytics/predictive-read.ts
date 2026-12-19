import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingMessageSend, MarketingMessageSendEvent, MarketingRfmSnapshot } from "../../data/entities.js";
import { collectingPredictiveData, churnRiskFor, ltvTierFor, nextOrderDays, PREDICTIVE_COLLECTING_THRESHOLD } from "../engine/predictive.js";
import { grossPercentile, projectCustomerValue } from "../engine/rfm.js";
import { SALES_ORDERS } from "../external/tables.js";
import { hasSales } from "../capabilities.js";
import { loadValueBoundaries } from "../value-boundaries.js";
import { loadExplainableSto } from "./sto.js";
import type { SubjectScope } from "../scope.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export type PredictiveContactRow = {
    subjectEntityId: string;
    churnRisk: string;
    why: string[];
    ltvTier: string;
    projectedLtv: number | null;
    nextOrderDays: number | null;
    cycleDays: number | null;
    daysSinceLast: number | null;
    recentEngagements: number;
};
async function recentEngagementCount(em: EntityManager, scope: SubjectScope, subjectEntityId: string, now: Date): Promise<number> {
    const since = new Date(now.getTime() - 90 * 86400000);
    const sends = await findWithDecryption(em, MarketingMessageSend, {
        ...scope,
        subjectEntityId,
        sentAt: { $gte: since },
    }, { fields: ['id', 'runId'] }, scope);
    if (sends.length === 0)
        return 0;
    const sendIds = sends.map((send) => send.id);
    const runIds = sends.map((send) => send.runId).filter((id): id is string => Boolean(id));
    return em.count(MarketingMessageSendEvent, {
        ...scope,
        type: { $in: ['opened', 'clicked'] },
        occurredAt: { $gte: since },
        $or: [
            ...(sendIds.length ? [{ sendId: { $in: sendIds } }] : []),
            ...(runIds.length ? [{ runId: { $in: runIds } }] : []),
        ],
    });
}
export async function computeContactPredictive(em: EntityManager, scope: SubjectScope, subjectEntityId: string, now: Date, buyerCount: number): Promise<PredictiveContactRow> {
    const boundaries = await loadValueBoundaries(em, scope);
    const orders = await em.getConnection().execute<Array<{
        placed_at: Date | string;
        grand_total_gross_amount: string;
    }>>(`select placed_at, grand_total_gross_amount from ${SALES_ORDERS}
      where tenant_id = ? and organization_id = ? and customer_entity_id = ?
        and deleted_at is null
      order by placed_at asc`, [scope.tenantId, scope.organizationId, subjectEntityId]);
    const placed = (orders ?? []).map((row) => new Date(row.placed_at)).filter((date) => !Number.isNaN(date.getTime()));
    const totalGross = (orders ?? []).reduce((sum, row) => sum + (Number.parseFloat(row.grand_total_gross_amount) || 0), 0);
    const last = placed[placed.length - 1];
    const first = placed[0];
    const daysSinceLast = last ? Math.floor((now.getTime() - last.getTime()) / 86400000) : null;
    const gaps: number[] = [];
    for (let i = 1; i < placed.length; i += 1) {
        gaps.push(Math.round((placed[i].getTime() - placed[i - 1].getTime()) / 86400000));
    }
    gaps.sort((a, b) => a - b);
    const cycleDays = gaps.length ? gaps[Math.floor(gaps.length / 2)] : null;
    const projection = projectCustomerValue({
        count: placed.length,
        totalGross,
        firstPlacedAt: first?.toISOString(),
        daysSinceLast: daysSinceLast ?? undefined,
    }, now);
    const snapshot = await findOneWithDecryption(em, MarketingRfmSnapshot, { ...scope, subjectEntityId }, undefined, scope);
    const recentEngagements = await recentEngagementCount(em, scope, subjectEntityId, now);
    const contact = {
        orderCount: placed.length,
        daysSinceLast,
        cycleDays,
        projectedAnnualGross: projection?.projectedAnnualGross ?? null,
        rfm: snapshot && (snapshot.currentGroup === 'at_risk' || snapshot.currentGroup === 'hibernating')
            ? { recency: 1, frequency: 2, monetary: 2, cell: '122', total: 5 }
            : snapshot
                ? { recency: 4, frequency: 4, monetary: 4, cell: '444', total: 12 }
                : null,
        buyerCount,
        recentEngagements,
    };
    const churn = churnRiskFor(contact);
    const percentile = grossPercentile(totalGross, boundaries);
    const tier = ltvTierFor(contact.projectedAnnualGross, percentile);
    return {
        subjectEntityId,
        churnRisk: churn.risk,
        why: churn.why,
        ltvTier: tier,
        projectedLtv: contact.projectedAnnualGross,
        nextOrderDays: nextOrderDays(contact),
        cycleDays,
        daysSinceLast,
        recentEngagements,
    };
}
export async function loadPredictiveSummary(em: EntityManager, scope: SubjectScope, now = new Date()) {
    const boundaries = await loadValueBoundaries(em, scope);
    const buyerCount = boundaries.buyerCount ?? 0;
    if (collectingPredictiveData(buyerCount) || !await hasSales(em)) {
        return {
            collecting: true,
            buyerCount,
            threshold: PREDICTIVE_COLLECTING_THRESHOLD,
            highChurn: 0,
            atRiskLtv: 0,
            ltvTiers: { vip: 0, high: 0, medium: 0, low: 0 },
            nextOrder14d: 0,
            contacts: [] as PredictiveContactRow[],
        };
    }
    const snapshots = await findWithDecryption(em, MarketingRfmSnapshot, scope, undefined, scope);
    const contacts: PredictiveContactRow[] = [];
    let highChurn = 0;
    let atRiskLtv = 0;
    let nextOrder14d = 0;
    const ltvTiers = { vip: 0, high: 0, medium: 0, low: 0 };
    for (const snapshot of snapshots.slice(0, 500)) {
        const row = await computeContactPredictive(em, scope, snapshot.subjectEntityId, now, buyerCount);
        if (row.churnRisk === 'high') {
            highChurn += 1;
            atRiskLtv += row.projectedLtv ?? 0;
        }
        if (row.ltvTier !== 'insufficient_history' && row.ltvTier in ltvTiers) {
            ltvTiers[row.ltvTier as keyof typeof ltvTiers] += 1;
        }
        if (row.nextOrderDays != null && row.nextOrderDays <= 14)
            nextOrder14d += 1;
        contacts.push(row);
    }
    contacts.sort((left, right) => Number(right.projectedLtv ?? 0) - Number(left.projectedLtv ?? 0));
    return {
        collecting: false,
        buyerCount,
        threshold: PREDICTIVE_COLLECTING_THRESHOLD,
        highChurn,
        atRiskLtv: Math.round(atRiskLtv * 100) / 100,
        ltvTiers,
        nextOrder14d,
        contacts: contacts.filter((row) => row.churnRisk === 'high').slice(0, 25),
    };
}
export async function loadContactPredictive(em: EntityManager, scope: SubjectScope, subjectEntityId: string, now = new Date()) {
    const boundaries = await loadValueBoundaries(em, scope);
    const sto = await loadExplainableSto(em, scope, { subjectEntityId });
    if (collectingPredictiveData(boundaries.buyerCount) || !await hasSales(em)) {
        return { collecting: true, buyerCount: boundaries.buyerCount, threshold: PREDICTIVE_COLLECTING_THRESHOLD, sto };
    }
    const contact = await computeContactPredictive(em, scope, subjectEntityId, now, boundaries.buyerCount);
    return { collecting: false, contact, sto };
}
