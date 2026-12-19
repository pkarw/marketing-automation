import { UNASSIGNED_CHANNEL_ID } from "./engine/channel-bucket.js";
export function parseSalesChannelFilter(value) {
    if (!value || value === 'all')
        return { mode: 'all' };
    if (value === 'unassigned' || value === UNASSIGNED_CHANNEL_ID)
        return { mode: 'unassigned' };
    return { mode: 'channel', salesChannelId: value };
}
export function salesChannelWhere(filter) {
    if (filter.mode === 'all')
        return {};
    if (filter.mode === 'unassigned')
        return { salesChannelId: null };
    return { salesChannelId: filter.salesChannelId };
}
export function matchesSalesChannel(salesChannelId, filter) {
    if (filter.mode === 'all')
        return true;
    if (filter.mode === 'unassigned')
        return !salesChannelId;
    return salesChannelId === filter.salesChannelId;
}
export function brandQueryParam(salesChannelId) {
    if (!salesChannelId)
        return '';
    return `salesChannelId=${encodeURIComponent(salesChannelId)}`;
}
