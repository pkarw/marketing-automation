/**
 * Sales-channel buckets for brand-level revenue.
 *
 * `sales_orders.channel_id` is nullable. Orders with no channel must land in an explicit
 * Default / Unassigned bucket so the sum of brand totals equals the organisation total.
 */
export const UNASSIGNED_CHANNEL_ID = '__unassigned__';
export type ChannelAmount = {
    channelId: string | null;
    amount: number;
};
export type ChannelBucket = {
    channelId: string;
    amount: number;
    unassigned: boolean;
};
export function channelBucketKey(channelId: string | null | undefined): string {
    return channelId && channelId.trim() !== '' ? channelId : UNASSIGNED_CHANNEL_ID;
}
export function reconcileChannelTotals(rows: ChannelAmount[]): {
    buckets: ChannelBucket[];
    total: number;
    unassigned: number;
} {
    const map = new Map<string, ChannelBucket>();
    let total = 0;
    for (const row of rows) {
        const key = channelBucketKey(row.channelId);
        const amount = Number.isFinite(row.amount) ? row.amount : 0;
        total += amount;
        const existing = map.get(key) ?? { channelId: key, amount: 0, unassigned: key === UNASSIGNED_CHANNEL_ID };
        existing.amount += amount;
        map.set(key, existing);
    }
    const buckets = [...map.values()].map((bucket) => ({
        ...bucket,
        amount: Math.round(bucket.amount * 100) / 100,
    }));
    const unassigned = buckets.find((bucket) => bucket.unassigned)?.amount ?? 0;
    return {
        buckets,
        total: Math.round(total * 100) / 100,
        unassigned,
    };
}
export function brandSumsMatchOrgTotal(buckets: ChannelBucket[], orgTotal: number): boolean {
    const sum = buckets.reduce((acc, bucket) => acc + bucket.amount, 0);
    return Math.abs(sum - orgTotal) < 0.005;
}
