export function accumulateFxOnce(conversions) {
    const seen = new Set();
    const fxMap = new Map();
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
export function bucketRevenueSeries(conversions) {
    const days = new Map();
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
export function attributedTotal(shares) {
    return Math.round(shares.reduce((sum, share) => sum + share.amount, 0) * 100) / 100;
}
