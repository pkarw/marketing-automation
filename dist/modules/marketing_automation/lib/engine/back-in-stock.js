export function isRestocked(previous, next) {
    const wasOut = previous === null || previous === 'out_of_stock';
    const nowAvailable = next.canFulfil && (next.state === 'in_stock' || next.state === 'low_stock' || next.state === 'not_tracked');
    return wasOut && nowAvailable;
}
export function nextBatchSize(availableQuantity, batchSize, haltBelow) {
    if (availableQuantity !== null && availableQuantity < haltBelow)
        return 0;
    if (availableQuantity === null)
        return Math.max(0, batchSize);
    return Math.max(0, Math.min(batchSize, Math.floor(availableQuantity)));
}
