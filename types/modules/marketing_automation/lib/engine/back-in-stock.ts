export type StockState = 'in_stock' | 'low_stock' | 'out_of_stock' | 'backorder' | 'preorder' | 'not_tracked';
export function isRestocked(previous: StockState | null, next: {
    state: string;
    canFulfil: boolean;
}): boolean {
    const wasOut = previous === null || previous === 'out_of_stock';
    const nowAvailable = next.canFulfil && (next.state === 'in_stock' || next.state === 'low_stock' || next.state === 'not_tracked');
    return wasOut && nowAvailable;
}
export function nextBatchSize(availableQuantity: number | null, batchSize: number, haltBelow: number): number {
    if (availableQuantity !== null && availableQuantity < haltBelow)
        return 0;
    if (availableQuantity === null)
        return Math.max(0, batchSize);
    return Math.max(0, Math.min(batchSize, Math.floor(availableQuantity)));
}
