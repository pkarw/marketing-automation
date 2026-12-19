export const CART_SUMMARY_DEFAULTS = {
    layout: 'list',
    maxItems: 3,
    showThumbnails: true,
    showPrices: true,
    showCta: true,
    stockGuardrail: {
        enabled: true,
        onOutOfStock: 'hide',
        lowStockBadge: true,
        lowStockThreshold: 5,
    },
};
export function decideCartLine(guard, availability) {
    if (!guard.enabled)
        return { action: 'keep', badge: null, unavailable: false };
    const out = !availability || availability.state === 'out_of_stock' || availability.canFulfil === false;
    if (out) {
        if (guard.onOutOfStock === 'skip_email')
            return { action: 'skip_email' };
        if (guard.onOutOfStock === 'hide')
            return { action: 'hide' };
        return { action: 'keep', badge: null, unavailable: true };
    }
    const qty = availability?.availableQuantity;
    const low = guard.lowStockBadge && (availability?.state === 'low_stock' || (typeof qty === 'number' && qty <= guard.lowStockThreshold));
    return { action: 'keep', badge: low ? `Last ${qty ?? guard.lowStockThreshold}` : null, unavailable: false };
}
export const SAMPLE_CART_LINES = [
    { sku: 'ETH-1KG', title: 'Ethiopia Yirgacheffe 1 kg', quantity: 2, unitPrice: '89.00 PLN', imageUrl: null },
    { sku: 'V60-WHT', title: 'V60 ceramic dripper white', quantity: 1, unitPrice: '89.00 PLN', imageUrl: null },
    { sku: 'FLT-100', title: 'Paper filters 100 pack', quantity: 1, unitPrice: '45.00 PLN', imageUrl: null },
];
