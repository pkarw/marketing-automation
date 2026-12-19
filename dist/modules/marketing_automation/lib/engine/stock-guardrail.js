export function decideStockGuardrail(block, availability, fallbacks) {
    const guard = block.stockGuardrail;
    if (!guard?.enabled || !block.productId)
        return { action: 'keep' };
    const out = !availability || availability.state === 'out_of_stock' || availability.canFulfil === false;
    if (!out) {
        const threshold = guard.lowStockBadge?.threshold ?? 5;
        const qty = availability?.availableQuantity;
        const low = guard.lowStockBadge?.enabled && (availability?.state === 'low_stock' || (typeof qty === 'number' && qty <= threshold));
        return { action: 'keep', badge: low ? (guard.lowStockBadge?.label ?? null) : null };
    }
    if (guard.onOutOfStock === 'hide')
        return { action: 'hide' };
    if (guard.onOutOfStock === 'skip_email')
        return { action: 'skip_email' };
    const substitute = fallbacks.find((entry) => entry.availability?.canFulfil && entry.availability.state !== 'out_of_stock');
    if (substitute)
        return { action: 'substitute', productId: substitute.productId };
    return { action: 'hide' };
}
export function collectProductCardIds(document) {
    const items = [];
    const seen = new Set();
    for (const section of document.sections) {
        for (const column of section.columns) {
            for (const block of column.blocks) {
                if (block.type !== 'product_card' || !block.productId)
                    continue;
                const key = `${block.productId}:${block.variantId ?? ''}`;
                if (seen.has(key))
                    continue;
                seen.add(key);
                items.push({ productId: block.productId, variantId: block.variantId ?? null });
                for (const fallback of block.stockGuardrail?.fallbackProductIds ?? []) {
                    const fallbackKey = `${fallback}:`;
                    if (seen.has(fallbackKey))
                        continue;
                    seen.add(fallbackKey);
                    items.push({ productId: fallback, variantId: null });
                }
            }
        }
    }
    return items;
}
