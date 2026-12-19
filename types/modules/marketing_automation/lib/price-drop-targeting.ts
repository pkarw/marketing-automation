/**
 * Price-Drop 2.0 targeting.
 *
 * Open Mercato 0.12 ships an optional `cart` module with `carts.status = 'abandoned'` and
 * `cart_lines.product_id`, but the admin list query has no `catalogProductId` filter and this
 * module does not require `cart`. Until a stable abandoned-cart-by-product contract exists,
 * alerts target `marketing_product_watches` only. The extension point below is the seam a
 * later reader can fill without rewriting the subscriber.
 */
export type PriceDropAudience = {
    subjectEntityIds: string[];
    source: 'watches' | 'watches_and_carts';
};
export async function resolvePriceDropAudience(input: {
    watchSubjectIds: string[];
    includeAbandonedCarts: boolean;
    catalogProductId?: string | null;
}): Promise<PriceDropAudience> {
    if (!input.includeAbandonedCarts) {
        return { subjectEntityIds: [...new Set(input.watchSubjectIds)], source: 'watches' };
    }
    // Cart targeting stays off: there is no stable query by catalogProductId.
    return { subjectEntityIds: [...new Set(input.watchSubjectIds)], source: 'watches' };
}
