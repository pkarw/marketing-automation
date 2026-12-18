'use client';
import * as React from "react";
import { useRouter } from "next/navigation";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { RowActions, type RowActionItem } from "@open-mercato/ui/backend/RowActions";
import { StatusBadge, type StatusBadgeVariant } from "@open-mercato/ui/primitives/status-badge";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { Button } from "@open-mercato/ui/primitives/button";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AiDraftBadge } from "../ai/AiDraftBadge.js";
type BroadcastRow = {
    id: string;
    name: string;
    subject?: string;
    isEnabled: boolean;
    origin: 'ai' | 'mcp' | null;
    reviewedAt: string | null;
    metrics?: {
        sent: number;
        openRate: number | null;
        ctr: number | null;
    };
    broadcastConfig: {
        scheduledAt?: string | null;
        abTest?: {
            enabled?: boolean;
        } | null;
    } | null;
};
type Status = 'draft' | 'scheduled' | 'sending' | 'sent' | 'canceled';
function statusOf(row: BroadcastRow, now: number): Status {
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
function formatRate(rate: number | null | undefined): string {
    return rate == null ? '—' : `${(rate * 100).toFixed(1)}%`;
}
const VARIANTS: Record<Status, StatusBadgeVariant> = {
    draft: 'neutral',
    scheduled: 'info',
    sending: 'warning',
    sent: 'success',
    canceled: 'error',
};
export function BroadcastListView() {
    const t = useT();
    const router = useRouter();
    const [rows, setRows] = React.useState<BroadcastRow[]>([]);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const load = React.useCallback(() => {
        setLoadFailed(false);
        void apiCall<{
            items?: BroadcastRow[];
        }>('/api/marketing_automation/broadcasts').then((result) => {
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
    const columns = React.useMemo<ColumnDef<BroadcastRow>[]>(() => [
        {
            accessorKey: 'name',
            header: t('marketing_automation.broadcast.column.name', 'Name'),
            cell: ({ row }) => (<div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-foreground">{row.original.name}</span>
            {row.original.broadcastConfig?.abTest?.enabled ? <StatusBadge variant="info">{t('marketing_automation.broadcast.badge.ab', 'A/B test')}</StatusBadge> : null}
            <AiDraftBadge origin={row.original.origin} reviewedAt={row.original.reviewedAt}/>
          </div>
          <div className="text-xs text-muted-foreground">{row.original.subject ?? ''}</div>
        </div>),
        },
        {
            id: 'status',
            header: t('marketing_automation.broadcast.column.status', 'Status'),
            cell: ({ row }) => {
                const status = statusOf(row.original, Date.now());
                const progress = status === 'sending' && row.original.metrics ? ` ${row.original.metrics.sent}` : '';
                return <StatusBadge variant={VARIANTS[status]}>{`${t(`marketing_automation.broadcast.status.${status}`, status)}${progress}`}</StatusBadge>;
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
                const actions: RowActionItem[] = [
                    { id: 'edit', label: t('marketing_automation.action.edit', 'Edit'), onSelect: () => router.push(`/backend/marketing/broadcasts/${row.original.id}`) },
                    { id: 'results', label: t('marketing_automation.broadcast.results', 'Results'), onSelect: () => router.push(`/backend/marketing/broadcasts/${row.original.id}/results`) },
                    { id: 'duplicate', label: t('marketing_automation.studio.template.duplicate', 'Duplicate'), onSelect: () => void duplicate(row.original.id) },
                    { id: 'cancel', label: t('marketing_automation.broadcast.cancel', 'Cancel'), onSelect: () => void cancel(row.original.id) },
                ];
                return <RowActions items={actions}/>;
            },
        },
    ], [router, t]);
    const duplicate = async (id: string) => {
        try {
            const created = await apiCallOrThrow<{
                id: string;
            }>(`/api/marketing_automation/broadcasts/${id}/duplicate`, { method: 'POST' });
            if (created.result?.id)
                router.push(`/backend/marketing/broadcasts/${created.result.id}`);
        }
        catch {
            flash(t('marketing_automation.errors.saveFailed', 'Could not save the campaign.'), 'error');
        }
    };
    const cancel = async (id: string) => {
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
        return (<ErrorMessage label={t('marketing_automation.broadcast.loadFailed', 'Could not load broadcasts.')} action={<Button type="button" variant="outline" size="sm" onClick={() => load()}>{t('marketing_automation.runs.retry', 'Try again')}</Button>}/>);
    }
    return (<DataTable title={t('marketing_automation.broadcast.list', 'Broadcasts')} columns={columns} data={rows} pagination={{ page: 1, pageSize: 50, total: rows.length, totalPages: 1, onPageChange: () => undefined, pageSizeOptions: [50], onPageSizeChange: () => undefined }} emptyState={<p className="text-sm text-muted-foreground">{t('marketing_automation.broadcast.empty', 'No broadcasts yet. Create one when you are ready to write to a list.')}</p>}/>);
}
