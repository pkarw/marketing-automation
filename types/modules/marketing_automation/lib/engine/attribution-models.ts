/**
 * First-touch, last-touch and linear attribution, kept pure.
 *
 * The SQL that finds touches lives outside `lib/engine/`. This file only decides how a conversion's
 * revenue is shared once the touches are known, which is the part a unit test can hold still.
 */
export type AttributionModel = 'first_touch' | 'last_touch' | 'linear';
export type ModelTouch = {
    conversionId: string;
    sourceId: string;
    occurredAt: Date;
    amount: number;
    currencyCode: string | null;
};
export type ModelShare = {
    conversionId: string;
    sourceId: string;
    weight: number;
    amount: number;
    currencyCode: string | null;
};
function uniqueTouches(touches: ModelTouch[]): ModelTouch[] {
    const seen = new Set<string>();
    const unique: ModelTouch[] = [];
    for (const touch of touches) {
        const key = `${touch.conversionId}::${touch.sourceId}`;
        if (seen.has(key))
            continue;
        seen.add(key);
        unique.push(touch);
    }
    return unique;
}
function byConversion(touches: ModelTouch[]): Map<string, ModelTouch[]> {
    const grouped = new Map<string, ModelTouch[]>();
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
export function attributeByModel(touches: ModelTouch[], model: AttributionModel): ModelShare[] {
    const shares: ModelShare[] = [];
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
export function attributeFirstTouch(touches: ModelTouch[]): ModelShare[] {
    return attributeByModel(touches, 'first_touch');
}
export function attributeLastTouch(touches: ModelTouch[]): ModelShare[] {
    return attributeByModel(touches, 'last_touch');
}
