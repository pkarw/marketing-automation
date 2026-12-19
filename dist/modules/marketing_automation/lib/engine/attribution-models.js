function uniqueTouches(touches) {
    const seen = new Set();
    const unique = [];
    for (const touch of touches) {
        const key = `${touch.conversionId}::${touch.sourceId}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        unique.push(touch);
    }
    return unique;
}
function byConversion(touches) {
    const grouped = new Map();
    for (const touch of uniqueTouches(touches)) {
        const list = grouped.get(touch.conversionId) ?? [];
        list.push(touch);
        grouped.set(touch.conversionId, list);
    }
    for (const list of grouped.values()) {
        list.sort((left, right) => left.occurredAt.getTime() - right.occurredAt.getTime());
    }
    return grouped;
}
export function attributeByModel(touches, model) {
    const shares = [];
    for (const [conversionId, conversionTouches] of byConversion(touches)) {
        if (conversionTouches.length === 0)
            continue;
        if (model === 'first_touch') {
            const first = conversionTouches[0];
            shares.push({
                conversionId,
                sourceId: first.sourceId,
                weight: 1,
                amount: first.amount,
                currencyCode: first.currencyCode,
            });
            continue;
        }
        if (model === 'last_touch') {
            const last = conversionTouches[conversionTouches.length - 1];
            shares.push({
                conversionId,
                sourceId: last.sourceId,
                weight: 1,
                amount: last.amount,
                currencyCode: last.currencyCode,
            });
            continue;
        }
        const weight = 1 / conversionTouches.length;
        for (const touch of conversionTouches) {
            shares.push({
                conversionId,
                sourceId: touch.sourceId,
                weight,
                amount: touch.amount * weight,
                currencyCode: touch.currencyCode,
            });
        }
    }
    return shares.map((share) => ({ ...share, amount: Math.round(share.amount * 100) / 100 }));
}
export function attributeFirstTouch(touches) {
    return attributeByModel(touches, 'first_touch');
}
export function attributeLastTouch(touches) {
    return attributeByModel(touches, 'last_touch');
}
