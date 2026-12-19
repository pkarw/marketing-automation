/**
 * Named RFM groups for presets and transition events.
 *
 * Quintile scoring still refuses a tiny shop (`MINIMUM_BUYERS_FOR_RFM`). Presets must still work on a
 * handful of buyers — a 10-customer installation is the case Klaviyo's 500-buyer floor excludes — so
 * this classifier uses relative rank rather than waiting for quintiles.
 */
export const RFM_GROUPS = [
    'champions',
    'loyal',
    'promising',
    'needs_attention',
    'at_risk',
    'hibernating',
] as const;
export type RfmGroup = (typeof RFM_GROUPS)[number];
export type RfmBuyer = {
    subjectEntityId: string;
    recencyDays: number;
    frequency: number;
    monetary: number;
};
function rank(values: number[], value: number, invert = false): number {
    if (values.length === 0)
        return 0;
    const sorted = [...values].sort((a, b) => a - b);
    const index = sorted.findIndex((entry) => entry >= value);
    const position = index < 0 ? sorted.length - 1 : index;
    const score = sorted.length === 1 ? 1 : position / (sorted.length - 1);
    return invert ? 1 - score : score;
}
export function classifyRfmGroup(buyer: RfmBuyer, population: RfmBuyer[]): RfmGroup {
    const recency = rank(population.map((row) => row.recencyDays), buyer.recencyDays, true);
    const frequency = rank(population.map((row) => row.frequency), buyer.frequency);
    const monetary = rank(population.map((row) => row.monetary), buyer.monetary);
    const combined = (recency + frequency + monetary) / 3;
    if (recency >= 0.7 && frequency >= 0.6 && monetary >= 0.6)
        return 'champions';
    if (frequency >= 0.6 && recency >= 0.4)
        return 'loyal';
    if (recency >= 0.7 && frequency < 0.4)
        return 'promising';
    if (recency >= 0.4 && combined >= 0.4)
        return 'needs_attention';
    if (recency < 0.4 && combined >= 0.3)
        return 'at_risk';
    return 'hibernating';
}
export function rfmPresetExpression(group: RfmGroup): Record<string, unknown> {
    const field = group === 'champions' || group === 'loyal' || group === 'promising'
        ? 'rfm.total'
        : 'rfm.recency';
    if (group === 'champions') {
        return { op: 'and', rules: [{ field: 'rfm.total', operator: 'gte', value: 12 }] };
    }
    if (group === 'loyal') {
        return { op: 'and', rules: [{ field: 'rfm.frequency', operator: 'gte', value: 4 }] };
    }
    if (group === 'promising') {
        return { op: 'and', rules: [{ field: 'rfm.recency', operator: 'gte', value: 4 }, { field: 'rfm.frequency', operator: 'lte', value: 2 }] };
    }
    if (group === 'needs_attention') {
        return { op: 'and', rules: [{ field: 'rfm.recency', operator: 'eq', value: 3 }] };
    }
    if (group === 'at_risk') {
        return { op: 'and', rules: [{ field: 'rfm.recency', operator: 'lte', value: 2 }, { field: 'rfm.frequency', operator: 'gte', value: 3 }] };
    }
    return { op: 'and', rules: [{ field, operator: 'lte', value: 2 }] };
}
