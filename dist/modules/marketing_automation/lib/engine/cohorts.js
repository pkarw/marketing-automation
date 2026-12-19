/**
 * Cohort retention windows over identified CRM customers.
 *
 * Pure: the caller supplies acquisition date and later order dates. Incomplete windows
 * (the cohort has not yet lived 60 days) are marked in-progress rather than shown as 0%.
 */
export const COHORT_WINDOWS = [30, 60, 90, 180];
function monthKey(date) {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}
function retainedInWindow(member, days) {
    const start = member.acquiredAt.getTime();
    const end = start + days * 86400000;
    return member.orderAts.some((at) => {
        const t = at.getTime();
        return t > start && t <= end;
    });
}
function revenueInWindow(member, days) {
    const start = member.acquiredAt.getTime();
    const end = start + days * 86400000;
    const hits = member.orderAts.filter((at) => {
        const t = at.getTime();
        return t >= start && t <= end;
    }).length;
    if (member.orderAts.length === 0)
        return 0;
    return (member.revenue / member.orderAts.length) * hits;
}
export function buildCohortMatrix(members, now, groupBy = 'month') {
    const groups = new Map();
    for (const member of members) {
        const key = groupBy === 'source'
            ? (member.source || 'unknown')
            : groupBy === 'campaign'
                ? (member.campaignId || 'unknown')
                : groupBy === 'channel'
                    ? (member.channelId || '__unassigned__')
                    : monthKey(member.acquiredAt);
        const list = groups.get(key) ?? [];
        list.push(member);
        groups.set(key, list);
    }
    return [...groups.entries()]
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, rows]) => ({
        key,
        customers: rows.length,
        windows: COHORT_WINDOWS.map((days) => {
            const oldest = Math.min(...rows.map((row) => row.acquiredAt.getTime()));
            const inProgress = now.getTime() - oldest < days * 86400000;
            const retained = rows.filter((row) => retainedInWindow(row, days)).length;
            const revenue = rows.reduce((sum, row) => sum + revenueInWindow(row, days), 0);
            return {
                days,
                retained,
                rate: rows.length === 0 ? null : retained / rows.length,
                revenue: Math.round(revenue * 100) / 100,
                inProgress,
            };
        }),
    }));
}
