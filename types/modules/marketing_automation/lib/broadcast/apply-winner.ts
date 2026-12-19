export const BROADCAST_WINNER_MIN_ORDERS = 10;
export function canApplyBroadcastWinner(ordersCount: number): boolean {
    return Number.isFinite(ordersCount) && ordersCount >= BROADCAST_WINNER_MIN_ORDERS;
}
export function applyBroadcastWinnerConfig(config: Record<string, unknown> | null | undefined, variantId: string): Record<string, unknown> {
    const current = config && typeof config === 'object' ? config : {};
    const abTest = current.abTest && typeof current.abTest === 'object'
        ? current.abTest as Record<string, unknown>
        : {};
    return {
        ...current,
        abTest: {
            ...abTest,
            winnerVariantId: variantId,
        },
    };
}
export function winningBroadcastVariant<T extends {
    variantId: string;
    revenueNetPaid?: number;
    ordersCount?: number;
}>(variants: T[]): T | null {
    if (variants.length === 0)
        return null;
    return [...variants].sort((left, right) => (right.revenueNetPaid ?? 0) - (left.revenueNetPaid ?? 0))[0] ?? null;
}
