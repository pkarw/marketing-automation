import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingRfmSnapshot, MarketingValueBoundaries } from "../../data/entities.js";
import { collectingPredictiveData, churnRiskFor, ltvTierFor, nextOrderDays, PREDICTIVE_COLLECTING_THRESHOLD } from "../engine/predictive.js";
import { projectCustomerValue } from "../engine/rfm.js";
import { SALES_ORDERS } from "../external/tables.js";
import { hasSales } from "../capabilities.js";
import { loadExplainableSto } from "./sto.js";
import type { SubjectScope } from "../scope.js";
export async function loadPredictiveSummary(em: EntityManager, scope: SubjectScope, now = new Date()) {
    const boundaries = await em.findOne(MarketingValueBoundaries, scope);
    const buyerCount = boundaries?.buyerCount ?? 0;
    if (collectingPredictiveData(buyerCount) || !await hasSales(em)) {
        return {
            collecting: true,
            buyerCount,
            threshold: PREDICTIVE_COLLECTING_THRESHOLD,
            highChurn: 0,
            atRiskLtv: 0,
            ltvTiers: { vip: 0, high: 0, medium: 0, low: 0 },
            nextOrder14d: 0,
            contacts: [] as Array<Record<string, unknown>>,
        };
    }
    const snapshots = await em.find(MarketingRfmSnapshot, scope);
    const contacts = [];
    let highChurn = 0;
    let atRiskLtv = 0;
    let nextOrder14d = 0;
    const ltvTiers = { vip: 0, high: 0, medium: 0, low: 0 };
    for (const snapshot of snapshots.slice(0, 500)) {
        const orders = await em.getConnection().execute<Array<{
            placed_at: Date | string;
            grand_total_gross_amount: string;
        }>>(`select placed_at, grand_total_gross_amount from ${SALES_ORDERS}
        where tenant_id = ? and organization_id = ? and customer_entity_id = ?
        order by placed_at asc`, [scope.tenantId, scope.organizationId, snapshot.subjectEntityId]);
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
        const contact = {
            orderCount: placed.length,
            daysSinceLast,
            cycleDays,
            projectedAnnualGross: projection?.projectedAnnualGross ?? null,
            rfm: snapshot.currentGroup === 'at_risk' || snapshot.currentGroup === 'hibernating'
                ? { recency: 1, frequency: 2, monetary: 2, cell: '122', total: 5 }
                : { recency: 4, frequency: 4, monetary: 4, cell: '444', total: 12 },
            buyerCount,
            recentEngagements: 0,
        };
        const churn = churnRiskFor(contact);
        const tier = ltvTierFor(contact.projectedAnnualGross, null);
        const nextDays = nextOrderDays(contact);
        if (churn.risk === 'high') {
            highChurn += 1;
            atRiskLtv += contact.projectedAnnualGross ?? 0;
        }
        if (tier !== 'insufficient_history')
            ltvTiers[tier] += 1;
        if (nextDays != null && nextDays <= 14)
            nextOrder14d += 1;
        contacts.push({
            subjectEntityId: snapshot.subjectEntityId,
            churnRisk: churn.risk,
            why: churn.why,
            ltvTier: tier,
            projectedLtv: contact.projectedAnnualGross,
            nextOrderDays: nextDays,
            cycleDays,
            daysSinceLast,
        });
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
    const summary = await loadPredictiveSummary(em, scope, now);
    const sto = await loadExplainableSto(em, scope, { subjectEntityId });
    if (summary.collecting) {
        return { collecting: true, buyerCount: summary.buyerCount, threshold: summary.threshold, sto };
    }
    const match = summary.contacts.find((row) => row.subjectEntityId === subjectEntityId);
    return { collecting: false, contact: match ?? { subjectEntityId, churnRisk: 'insufficient_history' }, sto };
}
