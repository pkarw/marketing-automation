"use client";
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ListEmptyState } from "@open-mercato/ui/backend/filters/ListEmptyState";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { Button } from "@open-mercato/ui/primitives/button";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { formatDateTime } from "@open-mercato/shared/lib/time";
const LIST_LIMIT = 100;
const STATUS_VARIANTS = {
    ok: 'success',
    running: 'info',
    failed: 'error',
};
/**
 * Collapses consecutive runs that found no work into one row.
 *
 * The due-run scan fires every ninety seconds whether or not a journey is waiting, so an installation at rest
 * produced a screen of identical rows reading "completed, 0, 0, 0" for ever — every row saying nothing
 * happened, which answers neither question this page exists for. Deleting those rows instead would be worse:
 * "the scan ran and found nothing" and "the scan stopped running" would become indistinguishable, and telling
 * those two apart is the main reason to open this page at all.
 *
 * So they are summarised rather than hidden. The group keeps the newest run's own row, because that timestamp
 * is the proof the job is alive, and carries the count and the oldest start so the quiet stretch is legible.
 * Only a genuinely uneventful run collapses: anything with a counter above zero, an error, or a status other
 * than `ok` stays a row of its own.
 */
function collapseIdleRuns(rows) {
    const didNothing = (row) => (row.status === 'ok'
        && !row.error
        && Object.values(row.counters ?? {}).every((value) => value === 0));
    const out = [];
    for (const row of rows) {
        const previous = out[out.length - 1];
        if (previous && previous.kind === row.kind && didNothing(previous) && didNothing(row)) {
            previous.idleRun = {
                count: (previous.idleRun?.count ?? 1) + 1,
                oldestStartedAt: row.startedAt,
            };
            continue;
        }
        out.push({ ...row });
    }
    return out;
}
export default function MarketingJobsPage() {
    const t = useT();
    const scopeVersion = useOrganizationScopeVersion();
    const [rows, setRows] = React.useState([]);
    const [truncated, setTruncated] = React.useState(false);
    /**
     * Dispatches that never ran, which until now nothing displayed.
     *
     * They were written to a table, pruned at thirty days, and never shown, while `lib/dead-letter.ts` argued —
     * correctly — that automatic replay is wrong because "replay belongs behind a person deciding". This is the
     * screen that person needed.
     */
    const [deadLetters, setDeadLetters] = React.useState([]);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const load = React.useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        try {
            const result = await apiCall('/api/marketing_automation/jobs?limit=100');
            /**
             * A non-ok response is not an empty list.
             *
             * `apiCall` resolves rather than throwing on 401/403/500, so the `catch` below only ever saw a
             * transport error — an expired session or a server fault fell through to an empty array and the page
             * rendered its "nothing here yet" state, which is the most reassuring possible lie.
             */
            if (!result.ok || !Array.isArray(result.result?.items)) {
                setRows([]);
                setTruncated(false);
                setLoadFailed(true);
                return;
            }
            setRows(result.result.items);
            setTruncated(result.result.items.length >= LIST_LIMIT);
            setDeadLetters(Array.isArray(result.result.deadLetters) ? result.result.deadLetters : []);
        }
        catch {
            setTruncated(false);
            setLoadFailed(true);
        }
        finally {
            setLoading(false);
        }
    }, []);
    React.useEffect(() => { void load(); }, [load, scopeVersion]);
    const columns = React.useMemo(() => [
        {
            accessorKey: 'kind',
            header: t('marketing_automation.jobs.columns.kind', 'Job'),
            cell: ({ row }) => t(`marketing_automation.jobs.kind.${row.original.kind}`, row.original.kind),
        },
        {
            accessorKey: 'startedAt',
            header: t('marketing_automation.jobs.columns.startedAt', 'Started'),
            meta: { truncate: false },
            cell: ({ row }) => formatDateTime(row.original.startedAt),
        },
        {
            id: 'status',
            header: t('marketing_automation.jobs.columns.status', 'Status'),
            cell: ({ row }) => (_jsx(StatusBadge, { variant: STATUS_VARIANTS[row.original.status] ?? 'neutral', children: t(`marketing_automation.jobs.status.${row.original.status}`, row.original.status) })),
        },
        {
            id: 'counters',
            header: t('marketing_automation.jobs.columns.counters', 'Result'),
            /**
             * The counters are the job's own vocabulary, so the labels carry the whole explanation.
             *
             * They used to read `checked: 8` — a key from the result blob with a number beside it, which is a
             * developer reading their own log. The counters themselves did not change; what they are CALLED did,
             * so the same row now reads "customers checked: 8" and needs no one to interpret it.
             */
            meta: { truncate: false },
            cell: ({ row }) => {
                const idle = row.original.idleRun;
                if (idle) {
                    return (_jsx("span", { className: "text-xs text-muted-foreground", children: t('marketing_automation.jobs.idleRuns', 'Nothing to do, {count} times in a row since {since}')
                            .replace('{count}', String(idle.count))
                            .replace('{since}', formatDateTime(idle.oldestStartedAt) ?? idle.oldestStartedAt) }));
                }
                const counters = row.original.counters ?? {};
                const entries = Object.entries(counters);
                if (entries.length === 0) {
                    return _jsx("span", { className: "text-xs text-muted-foreground", children: "\u2014" });
                }
                return (_jsx("span", { className: "flex flex-wrap gap-1", children: entries.map(([key, value]) => (_jsx("span", { className: "rounded-sm bg-muted px-2 py-1 text-xs text-muted-foreground", children: `${t(`marketing_automation.jobs.counter.${key}`, key)}: ${value}` }, key))) }));
            },
        },
        {
            id: 'campaign',
            header: t('marketing_automation.jobs.columns.campaign', 'Campaign'),
            cell: ({ row }) => (row.original.campaignId
                ? (_jsx("a", { className: "underline", href: `/backend/marketing/campaigns/${row.original.campaignId}`, children: t('marketing_automation.jobs.openCampaign', 'Open') }))
                : _jsx("span", { className: "text-xs text-muted-foreground", children: "\u2014" })),
        },
        {
            id: 'error',
            header: '',
            // Third-party failure text, so nothing here bounds its length but this.
            meta: { truncate: true, maxWidth: '320px' },
            cell: ({ row }) => (row.original.error
                ? _jsx("span", { className: "text-xs text-status-error-text", children: row.original.error })
                : null),
        },
    ], [t]);
    const displayRows = React.useMemo(() => collapseIdleRuns(rows), [rows]);
    const deadLetterColumns = React.useMemo(() => [
        {
            id: 'source',
            header: t('marketing_automation.jobs.deadLetters.columns.source', 'Source'),
            // The source is a queue name, which is longer than the default column: truncating cuts the badge in half.
            meta: { truncate: false },
            cell: ({ row }) => _jsx(StatusBadge, { variant: "error", dot: true, children: row.original.source }),
        },
        {
            id: 'event',
            header: t('marketing_automation.jobs.deadLetters.columns.event', 'Event'),
            meta: { truncate: true, maxWidth: '220px' },
            cell: ({ row }) => (_jsx("span", { className: "text-sm", children: row.original.eventId ?? t('marketing_automation.jobs.deadLetters.noEvent', 'no event id') })),
        },
        {
            accessorKey: 'createdAt',
            header: t('marketing_automation.jobs.columns.startedAt', 'Started'),
            meta: { truncate: false },
            cell: ({ row }) => formatDateTime(row.original.createdAt),
        },
        {
            id: 'error',
            header: t('marketing_automation.jobs.deadLetters.columns.error', 'Error'),
            // Already redacted on the way in — this is third-party failure text, so nothing else bounds it.
            meta: { truncate: true, maxWidth: '320px' },
            cell: ({ row }) => _jsx("span", { className: "text-xs text-muted-foreground", children: row.original.error }),
        },
    ], [t]);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx("div", { className: "mb-3 flex justify-end", children: _jsx(Button, { variant: "outline", onClick: () => void load(), children: t('marketing_automation.jobs.refresh', 'Refresh') }) }), loadFailed ? (_jsx("div", { className: "mb-3", children: _jsx(ErrorMessage, { label: t('marketing_automation.jobs.loadFailed', 'Could not load the job history.'), action: (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.jobs.retry', 'Try again') })) }) })) : null, !loadFailed && deadLetters.length > 0 ? (_jsxs("div", { className: "mb-4 space-y-2", children: [_jsx(SectionHeader, { title: t('marketing_automation.jobs.deadLetters.title', 'Dispatches that never ran'), count: deadLetters.length, help: {
                                title: t('marketing_automation.jobs.deadLetters.title', 'Dispatches that never ran'),
                                body: t('marketing_automation.help.jobs.deadLetters'),
                            } }), _jsx(DataTable, { columns: deadLetterColumns, data: deadLetters })] })) : null, loadFailed ? null : (_jsx(DataTable, { title: t('marketing_automation.jobs.title', 'Background jobs'), titleHeadingLevel: 1, titleHelp: {
                        title: t('marketing_automation.jobs.title', 'Background jobs'),
                        body: t('marketing_automation.help.page.jobs'),
                    }, columns: columns, data: displayRows, isLoading: loading, emptyState: (_jsx(ListEmptyState, { title: t('marketing_automation.jobs.emptyTitle', 'No job runs recorded yet'), description: t('marketing_automation.jobs.emptyBody', 'Scheduled campaigns and waiting journeys are processed in the background. Each pass appears here with what it did.') })) })), truncated ? (_jsx("div", { className: "mt-2 text-xs text-muted-foreground", children: t('marketing_automation.list.truncated', 'This screen lists at most {count} — there are probably more. Narrow what you are looking for rather than scrolling.')
                        .replace('{count}', String(LIST_LIMIT)) })) : null] }) }));
}
