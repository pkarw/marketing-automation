export function firstPlacedAtByCustomer(orders) {
    const first = new Map();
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
