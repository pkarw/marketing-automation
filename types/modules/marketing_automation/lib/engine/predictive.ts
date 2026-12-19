/**
 * Explainable churn / LTV / next-order labels built on the existing RFM and cadence engines.
 *
 * Never invents a score when history is too thin. `computeRfm` already returns null below
 * MINIMUM_BUYERS_FOR_RFM; this layer reports that as collecting-data rather than as zeros.
 */
import { MINIMUM_BUYERS_FOR_RFM, type RfmScores } from "./rfm.js";
export const MINIMUM_ORDERS_FOR_PERSONAL_CYCLE = 2;
export const PREDICTIVE_COLLECTING_THRESHOLD = MINIMUM_BUYERS_FOR_RFM;
export type ChurnRisk = 'high' | 'medium' | 'low' | 'insufficient_history';
export type LtvTier = 'vip' | 'high' | 'medium' | 'low' | 'insufficient_history';
export type PredictiveContact = {
    orderCount: number;
    daysSinceLast: number | null;
    cycleDays: number | null;
    projectedAnnualGross: number | null;
    rfm: RfmScores | null;
    buyerCount: number;
    recentEngagements: number;
};
export function collectingPredictiveData(buyerCount: number): boolean {
    return buyerCount < PREDICTIVE_COLLECTING_THRESHOLD;
}
export function churnRiskFor(contact: PredictiveContact): {
    risk: ChurnRisk;
    why: string[];
} {
    if (contact.orderCount < MINIMUM_ORDERS_FOR_PERSONAL_CYCLE || contact.daysSinceLast == null) {
        return { risk: 'insufficient_history', why: ['Need at least two orders to estimate a personal cycle.'] };
    }
    const cycle = contact.cycleDays && contact.cycleDays > 0 ? contact.cycleDays : 30;
    const overdue = contact.daysSinceLast / cycle;
    const why: string[] = [];
    if (overdue >= 1.5)
        why.push(`Last order ${contact.daysSinceLast} days ago; typical cycle ${cycle} days.`);
    if (contact.recentEngagements === 0)
        why.push('No opens or clicks on recent campaigns.');
    if (overdue >= 1.5 || (contact.rfm && contact.rfm.recency <= 2)) {
        return { risk: 'high', why: why.length ? why : ['Recency is in the lowest quintile for this shop.'] };
    }
    if (overdue >= 1 || (contact.rfm && contact.rfm.recency === 3)) {
        return { risk: 'medium', why: why.length ? why : ['Approaching the usual reorder window.'] };
    }
    return { risk: 'low', why: ['Recent purchase within the personal cycle.'] };
}
export function ltvTierFor(projectedAnnualGross: number | null, percentile: number | null): LtvTier {
    if (projectedAnnualGross == null)
        return 'insufficient_history';
    if (percentile != null && percentile >= 90)
        return 'vip';
    if (percentile != null && percentile >= 70)
        return 'high';
    if (percentile != null && percentile >= 40)
        return 'medium';
    if (projectedAnnualGross <= 0)
        return 'low';
    return percentile == null ? 'medium' : 'low';
}
export function nextOrderDays(contact: PredictiveContact): number | null {
    if (contact.orderCount < MINIMUM_ORDERS_FOR_PERSONAL_CYCLE || contact.cycleDays == null || contact.daysSinceLast == null) {
        return null;
    }
    return contact.cycleDays - contact.daysSinceLast;
}
