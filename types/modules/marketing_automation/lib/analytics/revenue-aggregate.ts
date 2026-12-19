/**
 * Unique-conversion money for the revenue dashboard.
 *
 * A conversion with three touchpoints is still one order. Summing the amount once per touch is how a
 * $96k deal became $288k on the FX tooltip and the KPI cards.
 */
export type ConversionMoney = {
    conversionId: string;
    currency: string;
    original: number;
    converted: number | null;
    rate: number | null;
    missing: boolean;
    placedAt: Date | string | null;
    stream: 'orders' | 'deals';
};
export type FxBucket = {
    currency: string;
    original: number;
    converted: number;
    rate: number | null;
    missing: boolean;
};
export function accumulateFxOnce(conversions: ConversionMoney[]): {
    fx: FxBucket[];
    missingFxCount: number;
} {
    const seen = new Set<string>();
    const fxMap = new Map<string, FxBucket>();
    let missingFxCount = 0;
    for (const row of conversions) {
        if (seen.has(row.conversionId))
            continue;
        seen.add(row.conversionId);
        if (row.missing)
            missingFxCount += 1;
        const bucket = fxMap.get(row.currency) ?? {
            currency: row.currency,
            original: 0,
            converted: 0,
            rate: row.rate,
            missing: false,
        };
        bucket.original += row.original;
        bucket.converted += row.converted ?? 0;
        bucket.rate = row.rate;
        bucket.missing = bucket.missing || row.missing;
        fxMap.set(row.currency, bucket);
    }
    return { fx: [...fxMap.values()], missingFxCount };
}
export function bucketRevenueSeries(conversions: Array<{
    placedAt: Date | string | null;
    stream: 'orders' | 'deals';
    amount: number;
}>): Array<{
    day: string;
    orders: number;
    deals: number;
}> {
    const days = new Map<string, {
        day: string;
        orders: number;
        deals: number;
    }>();
    for (const row of conversions) {
        if (!row.placedAt)
            continue;
        const day = new Date(row.placedAt).toISOString().slice(0, 10);
        const bucket = days.get(day) ?? { day, orders: 0, deals: 0 };
        if (row.stream === 'deals')
            bucket.deals += row.amount;
        else
            bucket.orders += row.amount;
        days.set(day, bucket);
    }
    return [...days.values()]
        .map((row) => ({
        day: row.day,
        orders: Math.round(row.orders * 100) / 100,
        deals: Math.round(row.deals * 100) / 100,
    }))
        .sort((left, right) => left.day.localeCompare(right.day));
}
export function attributedTotal(shares: Array<{
    amount: number;
}>): number {
    return Math.round(shares.reduce((sum, share) => sum + share.amount, 0) * 100) / 100;
}
