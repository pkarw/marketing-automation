import { UNASSIGNED_CHANNEL_ID } from "./engine/channel-bucket.js";
export type SalesChannelFilter = {
    mode: 'all';
} | {
    mode: 'channel';
    salesChannelId: string;
} | {
    mode: 'unassigned';
};
export function parseSalesChannelFilter(value: string | null | undefined): SalesChannelFilter {
    if (!value || value === 'all')
        return { mode: 'all' };
    if (value === 'unassigned' || value === UNASSIGNED_CHANNEL_ID)
        return { mode: 'unassigned' };
    return { mode: 'channel', salesChannelId: value };
}
export function salesChannelWhere(filter: SalesChannelFilter): Record<string, unknown> {
    if (filter.mode === 'all')
        return {};
    if (filter.mode === 'unassigned')
        return { salesChannelId: null };
    return { salesChannelId: filter.salesChannelId };
}
export function matchesSalesChannel(salesChannelId: string | null | undefined, filter: SalesChannelFilter): boolean {
    if (filter.mode === 'all')
        return true;
    if (filter.mode === 'unassigned')
        return !salesChannelId;
    return salesChannelId === filter.salesChannelId;
}
export function brandQueryParam(salesChannelId: string | null | undefined): string {
    if (!salesChannelId)
        return '';
    return `salesChannelId=${encodeURIComponent(salesChannelId)}`;
}
