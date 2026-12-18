'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { RowActions } from "@open-mercato/ui/backend/RowActions";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { Button } from "@open-mercato/ui/primitives/button";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AiDraftBadge } from "../ai/AiDraftBadge.js";
function statusOf(row, now) {
    const scheduledAt = row.broadcastConfig?.scheduledAt;
    const when = scheduledAt ? Date.parse(scheduledAt) : NaN;
    if (!row.isEnabled)
        return scheduledAt ? 'canceled' : 'draft';
    if (Number.isFinite(when) && when > now)
        return 'scheduled';
    if (Number.isFinite(when))
        return 'sent';
    return 'sending';
}
function formatRate(rate) {
    return rate == null ? '—' : `${(rate * 100).toFixed(1)}%`;
}
const VARIANTS = {
    draft: 'neutral',
    scheduled: 'info',
    sending: 'warning',
    sent: 'success',
    canceled: 'error',
};
export function BroadcastListView() {
    const t = useT();
    const router = useRouter();
    const [rows, setRows] = React.useState([]);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const load = React.useCallback(() => {
        setLoadFailed(false);
        void apiCall('/api/marketing_automation/broadcasts').then((result) => {
            if (!result.ok) {
                setLoadFailed(true);
                setRows([]);
                return;
            }
            setRows(result.result?.items ?? []);
        }).catch(() => {
            setLoadFailed(true);
            setRows([]);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const columns = React.useMemo(() => [
        {
            accessorKey: 'name',
            header: t('marketing_automation.broadcast.column.name', 'Name'),
            cell: ({ row }) => (_jsxs("div", { children: [_jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx("span", { className: "font-medium text-foreground", children: row.original.name }), row.original.broadcastConfig?.abTest?.enabled ? _jsx(StatusBadge, { variant: "info", children: t('marketing_automation.broadcast.badge.ab', 'A/B test') }) : null, _jsx(AiDraftBadge, { origin: row.original.origin, reviewedAt: row.original.reviewedAt })] }), _jsx("div", { className: "text-xs text-muted-foreground", children: row.original.subject ?? '' })] })),
        },
        {
            id: 'status',
            header: t('marketing_automation.broadcast.column.status', 'Status'),
            cell: ({ row }) => {
                const status = statusOf(row.original, Date.now());
                const progress = status === 'sending' && row.original.metrics ? ` ${row.original.metrics.sent}` : '';
                return _jsx(StatusBadge, { variant: VARIANTS[status], children: `${t(`marketing_automation.broadcast.status.${status}`, status)}${progress}` });
            },
        },
        { id: 'recipients', header: t('marketing_automation.broadcast.column.recipients', 'Recipients'), cell: ({ row }) => String(row.original.metrics?.sent ?? 0) },
        { id: 'open', header: t('marketing_automation.broadcast.column.openRate', 'Open rate'), cell: ({ row }) => formatRate(row.original.metrics?.openRate) },
        { id: 'ctr', header: t('marketing_automation.broadcast.column.ctr', 'CTR'), cell: ({ row }) => formatRate(row.original.metrics?.ctr) },
        { id: 'revenue', header: t('marketing_automation.broadcast.column.revenue', 'Revenue'), cell: () => '—' },
        {
            id: 'actions',
            header: '',
            cell: ({ row }) => {
                const actions = [
                    { id: 'edit', label: t('marketing_automation.action.edit', 'Edit'), onSelect: () => router.push(`/backend/marketing/broadcasts/${row.original.id}`) },
                    { id: 'results', label: t('marketing_automation.broadcast.results', 'Results'), onSelect: () => router.push(`/backend/marketing/broadcasts/${row.original.id}/results`) },
                    { id: 'duplicate', label: t('marketing_automation.studio.template.duplicate', 'Duplicate'), onSelect: () => void duplicate(row.original.id) },
                    { id: 'cancel', label: t('marketing_automation.broadcast.cancel', 'Cancel'), onSelect: () => void cancel(row.original.id) },
                ];
                return _jsx(RowActions, { items: actions });
            },
        },
    ], [router, t]);
    const duplicate = async (id) => {
        try {
            const created = await apiCallOrThrow(`/api/marketing_automation/broadcasts/${id}/duplicate`, { method: 'POST' });
            if (created.result?.id)
                router.push(`/backend/marketing/broadcasts/${created.result.id}`);
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
    };
    const cancel = async (id) => {
        try {
            await apiCallOrThrow(`/api/marketing_automation/campaigns/${id}/enabled`, {
                method: 'PUT',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ isEnabled: false }),
            });
            load();
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
    };
    if (loadFailed) {
        return (_jsx(ErrorMessage, { label: t('marketing_automation.broadcast.loadFailed', 'Could not load broadcasts.'), action: _jsx(Button, { type: "button", variant: "outline", size: "sm", onClick: () => load(), children: t('marketing_automation.runs.retry', 'Try again') }) }));
    }
    return (_jsx(DataTable, { title: t('marketing_automation.broadcast.list', 'Broadcasts'), columns: columns, data: rows, pagination: { page: 1, pageSize: 50, total: rows.length, totalPages: 1, onPageChange: () => undefined, pageSizeOptions: [50], onPageSizeChange: () => undefined }, emptyState: _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.broadcast.empty', 'No broadcasts yet. Create one when you are ready to write to a list.') }) }));
}
