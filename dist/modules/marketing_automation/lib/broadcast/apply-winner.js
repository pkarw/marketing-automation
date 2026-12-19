export const BROADCAST_WINNER_MIN_ORDERS = 10;
export function canApplyBroadcastWinner(ordersCount) {
    return Number.isFinite(ordersCount) && ordersCount >= BROADCAST_WINNER_MIN_ORDERS;
}
export function applyBroadcastWinnerConfig(config, variantId) {
    const current = config && typeof config === 'object' ? config : {};
    const abTest = current.abTest && typeof current.abTest === 'object'
        ? current.abTest
        : {};
    return {
        ...current,
        abTest: {
            ...abTest,
            winnerVariantId: variantId,
        },
    };
}
export function winningBroadcastVariant(variants) {
    if (variants.length === 0)
        return null;
    return [...variants].sort((left, right) => (right.revenueNetPaid ?? 0) - (left.revenueNetPaid ?? 0))[0] ?? null;
}
