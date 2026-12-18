export type CatalogProductHit = {
    id: string;
    title: string;
    sku: string;
    priceText: string;
    imageUrl: string;
    ctaUrl: string;
};
/**
 * One row from `GET /api/catalog/products?search=`.
 *
 * The list item uses `title`, `sku`, `default_media_url`, and a resolved `pricing.unit_price_net`
 * with `pricing.currency_code`. Older rows may only have `name` or `price`.
 */
export function catalogProductFromRow(row: Record<string, unknown>): CatalogProductHit | null {
    const id = typeof row.id === 'string' ? row.id : '';
    const title = stringOf(row.title) || stringOf(row.name);
    if (!id || !title)
        return null;
    const pricing = row.pricing && typeof row.pricing === 'object' ? row.pricing as Record<string, unknown> : null;
    const amount = pricing?.unit_price_net ?? row.price ?? row.priceText;
    const currency = stringOf(pricing?.currency_code) || stringOf(row.primary_currency_code);
    const priceText = amount == null || amount === '' ? '' : `${currency ? `${currency} ` : ''}${amount}`;
    const handle = stringOf(row.handle);
    return {
        id,
        title,
        sku: stringOf(row.sku),
        priceText,
        imageUrl: stringOf(row.default_media_url) || stringOf(row.imageUrl),
        ctaUrl: stringOf(row.url) || (handle ? `/products/${handle}` : ''),
    };
}
function stringOf(value: unknown): string {
    return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';
}
