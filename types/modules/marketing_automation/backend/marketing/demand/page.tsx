"use client";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { ACQUISITION_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ListEmptyState } from "@open-mercato/ui/backend/filters/ListEmptyState";
import { Button } from "@open-mercato/ui/primitives/button";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { KpiCard } from "@open-mercato/ui/backend/charts";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
const LIST_LIMIT = 100;
type DemandRow = {
    sku: string;
    watchKind?: string;
    watchers: number;
    notified: number;
    catalogProductId?: string | null;
    catalogVariantId?: string | null;
    stockState?: string | null;
    availableQuantity?: number | null;
};
type DemandTab = 'all' | 'back_in_stock' | 'price_drop';
export default function PriceWatchDemandPage() {
    const t = useT();
    const scopeVersion = useOrganizationScopeVersion();
    const runMutation = useMarketingMutation('demand');
    const [rows, setRows] = React.useState<DemandRow[]>([]);
    const [truncated, setTruncated] = React.useState(false);
    const [loading, setLoading] = React.useState(true);
    const [loadFailed, setLoadFailed] = React.useState(false);
    const [tab, setTab] = React.useState<DemandTab>('all');
    const [checking, setChecking] = React.useState(false);
    const load = React.useCallback(async () => {
        setLoading(true);
        setLoadFailed(false);
        try {
            const result = await apiCall<{
                items?: DemandRow[];
            }>('/api/marketing_automation/watches?limit=100');
            if (!result.ok || !Array.isArray(result.result?.items)) {
                setRows([]);
                setTruncated(false);
                setLoadFailed(true);
                return;
            }
            setRows(result.result.items);
            setTruncated(result.result.items.length >= LIST_LIMIT);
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
    const visible = rows.filter((row) => tab === 'all' || (row.watchKind ?? 'price_drop') === tab);
    const waiting = visible.reduce((sum, row) => sum + row.watchers, 0);
    const notified = visible.reduce((sum, row) => sum + row.notified, 0);
    const checkAvailability = async () => {
        const items = visible
            .filter((row) => row.catalogProductId)
            .map((row) => ({ catalogProductId: row.catalogProductId as string, catalogVariantId: row.catalogVariantId ?? null }));
        if (items.length === 0)
            return;
        setChecking(true);
        const result = await apiCall<{
            byItem?: Record<string, {
                state?: string;
                availableQuantity?: number | null;
            }>;
        }>('/api/marketing_automation/demand/check-availability', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ items }),
        });
        if (result.ok && result.result?.byItem) {
            setRows((current) => current.map((row) => {
                const key = `${row.catalogProductId ?? ''}:${row.catalogVariantId ?? ''}`;
                const stock = result.result?.byItem?.[key];
                return stock ? { ...row, stockState: stock.state ?? row.stockState, availableQuantity: stock.availableQuantity ?? row.availableQuantity } : row;
            }));
        }
        setChecking(false);
    };
    const columns = React.useMemo<ColumnDef<DemandRow>[]>(() => [
        {
            accessorKey: 'sku',
            header: t('marketing_automation.demand.columns.sku', 'Product'),
            cell: ({ row }) => <span className="font-mono text-xs">{row.original.sku}</span>,
        },
        {
            accessorKey: 'watchKind',
            header: t('marketing_automation.watches.kind', 'Alert type'),
            cell: ({ row }) => row.original.watchKind === 'back_in_stock'
                ? t('marketing_automation.watches.backInStock', 'Back in stock')
                : t('marketing_automation.watches.priceDrop', 'Price drop'),
        },
        {
            accessorKey: 'watchers',
            header: t('marketing_automation.demand.columns.watchers', 'Waiting'),
            cell: ({ row }) => <span className="tabular-nums font-medium">{row.original.watchers}</span>,
        },
        {
            accessorKey: 'notified',
            header: t('marketing_automation.demand.columns.notified', 'Already told'),
            cell: ({ row }) => <span className="tabular-nums">{row.original.notified}</span>,
        },
        {
            id: 'stock',
            header: t('marketing_automation.demand.columns.stock', 'Live stock'),
            cell: ({ row }) => {
                const state = row.original.stockState;
                const label = state === 'out_of_stock'
                    ? t('marketing_automation.stockGuardrail.outOfStock', 'Out of stock')
                    : state === 'low_stock'
                        ? t('marketing_automation.stockGuardrail.lowStock', 'Low stock')
                        : state === 'in_stock'
                            ? t('marketing_automation.stockGuardrail.inStock', 'In stock')
                            : t('marketing_automation.demand.stockUnknown', 'Unknown');
                return (<StatusBadge variant={state === 'out_of_stock' ? 'error' : state === 'low_stock' ? 'warning' : 'neutral'}>
            {label}{typeof row.original.availableQuantity === 'number' ? ` · ${row.original.availableQuantity}` : ''}
          </StatusBadge>);
            },
        },
    ], [t]);
    return (<Page>
      <PageBody>
        <MarketingSubNav items={ACQUISITION_TABS}/>
        {loadFailed ? (<div className="mb-3">
            <ErrorMessage label={t('marketing_automation.demand.loadFailed', 'Could not load the price watches.')} action={(<Button variant="outline" size="sm" onClick={() => { void load(); }}>
                  {t('marketing_automation.demand.retry', 'Try again')}
                </Button>)}/>
          </div>) : null}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <SegmentedControl value={tab} onValueChange={(value) => setTab(value as DemandTab)}>
            <SegmentedControlItem value="all">{t('marketing_automation.demand.tab.all', 'All')}</SegmentedControlItem>
            <SegmentedControlItem value="back_in_stock">{t('marketing_automation.watches.backInStock', 'Back in stock')}</SegmentedControlItem>
            <SegmentedControlItem value="price_drop">{t('marketing_automation.watches.priceDrop', 'Price drop')}</SegmentedControlItem>
          </SegmentedControl>
          <Button size="sm" variant="outline" disabled={checking} onClick={() => { void checkAvailability(); }}>
            {t('marketing_automation.demand.checkAvailability', 'Check availability now')}
          </Button>
          <Button size="sm" onClick={async () => {
            await runMutation(() => apiCallOrThrow('/api/marketing_automation/demand/send-batch', { method: 'POST' }));
            void load();
        }}>
            {t('marketing_automation.demand.sendBatch', 'Send batch now')}
          </Button>
        </div>
        <div className="mb-4 grid gap-3 md:grid-cols-3">
          <KpiCard title={t('marketing_automation.demand.kpi.skus', 'Watched products')} value={visible.length}/>
          <KpiCard title={t('marketing_automation.demand.columns.watchers', 'Waiting')} value={waiting}/>
          <KpiCard title={t('marketing_automation.demand.columns.notified', 'Already told')} value={notified}/>
        </div>
        <div className="mb-3 text-xs text-muted-foreground">
          {t('marketing_automation.demand.hint', 'A customer watching a product is the clearest signal a shop gets. A drop of 5% or more starts the campaign triggered by "Watched product price dropped".')}
        </div>
        {loadFailed ? null : (<DataTable title={t('marketing_automation.demand.title', 'Price watches')} titleHeadingLevel={1} titleHelp={{
                title: t('marketing_automation.demand.title', 'Price watches'),
                body: t('marketing_automation.help.page.demand'),
            }} columns={columns} data={visible} isLoading={loading} emptyState={(<ListEmptyState title={t('marketing_automation.demand.emptyTitle', 'Nobody is watching a product yet')} description={t('marketing_automation.demand.emptyBody', 'Watches are created through the API — a storefront or an app calls it when a customer asks to be told about a price.')}/>)}/>)}
        {truncated ? (<div className="mt-2 text-xs text-muted-foreground">
            {t('marketing_automation.list.truncated', 'This screen lists at most {count} — there are probably more. Narrow what you are looking for rather than scrolling.')
                .replace('{count}', String(LIST_LIMIT))}
          </div>) : null}
      </PageBody>
    </Page>);
}
