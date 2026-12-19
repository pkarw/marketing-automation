/**
 * Cohort acquisition is the customer's first placed order, not the CRM created_at.
 *
 * Using created_at collapsed a year of ERP orders into one empty row whenever every
 * customer record happened to be imported on the same day.
 */
export type OrderForCohort = {
    customerEntityId: string | null;
    placedAt: Date | string | null;
    deletedAt?: Date | string | null;
};
export function firstPlacedAtByCustomer(orders: OrderForCohort[]): Map<string, Date> {
    const first = new Map<string, Date>();
    for (const order of orders) {
        if (!order.customerEntityId || !order.placedAt || order.deletedAt)
            continue;
        const placed = order.placedAt instanceof Date ? order.placedAt : new Date(order.placedAt);
        if (Number.isNaN(placed.getTime()))
            continue;
        const existing = first.get(order.customerEntityId);
        if (!existing || placed.getTime() < existing.getTime())
            first.set(order.customerEntityId, placed);
    }
    return first;
}
