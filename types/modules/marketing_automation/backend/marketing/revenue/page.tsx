"use client";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { KpiCard } from "@open-mercato/ui/backend/charts";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Button } from "@open-mercato/ui/primitives/button";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../components/MarketingSubNav.js";
type RevenueResponse = {
    baseCurrency: string;
    orders: {
        gross: number;
        cancelled: number;
        refunded: number;
        netPaid: number;
        count: number;
        rpr: number;
    };
    deals: {
        attributed: number;
        count: number;
    };
    fx: Array<{
        currency: string;
        original: number;
        converted: number;
        rate: number | null;
        missing: boolean;
    }>;
    sources: Array<{
        sourceId: string;
        sourceType: string;
        conversions: number;
        revenue: number;
        rpr: number;
        stream: string;
    }>;
    missingFxCount: number;
};
export default function MarketingRevenuePage() {
    const t = useT();
    const scopeVersion = useOrganizationScopeVersion();
    const [model, setModel] = React.useState<'first_touch' | 'last_touch' | 'linear'>('last_touch');
    const [stream, setStream] = React.useState<'split' | 'orders' | 'deals'>('split');
    const [revenueMode, setRevenueMode] = React.useState<'net_paid' | 'gross_placed'>('net_paid');
    const [data, setData] = React.useState<RevenueResponse | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);
    const [drawer, setDrawer] = React.useState<RevenueResponse['sources'][number] | null>(null);
    const load = React.useCallback(async () => {
        setLoading(true);
        setFailed(false);
        const result = await apiCall<RevenueResponse>(`/api/marketing_automation/analytics/revenue?model=${model}&stream=${stream}&revenueMode=${revenueMode}`);
        if (result.ok && result.result)
            setData(result.result);
        else
            setFailed(true);
        setLoading(false);
    }, [model, stream, revenueMode]);
    React.useEffect(() => { void load(); }, [load, scopeVersion]);
    const columns: ColumnDef<RevenueResponse['sources'][number]>[] = [
        { id: 'source', header: t('marketing_automation.revenue.column.source', 'Source'), cell: ({ row }) => row.original.sourceId },
        { id: 'type', header: t('marketing_automation.revenue.column.type', 'Type'), cell: ({ row }) => row.original.stream === 'deals' ? t('marketing_automation.revenue.b2b', 'B2B Deal') : t('marketing_automation.revenue.b2c', 'Journey') },
        { id: 'conv', header: t('marketing_automation.revenue.column.conversions', 'Conversions'), cell: ({ row }) => row.original.conversions.toFixed(1) },
        { id: 'rev', header: t('marketing_automation.revenue.column.revenue', 'True Net Paid'), cell: ({ row }) => `${row.original.revenue.toFixed(2)} ${data?.baseCurrency ?? ''}` },
        { id: 'rpr', header: t('marketing_automation.revenue.column.rpr', 'RPR'), cell: ({ row }) => row.original.rpr.toFixed(2) },
    ];
    return (<Page>
      <PageBody>
        <MarketingSubNav items={OVERVIEW_TABS}/>
        <SectionHeader title={t('marketing_automation.revenue.title', 'Revenue and ROI')}/>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <SegmentedControl value={model} onValueChange={(value) => setModel(value as typeof model)}>
            <SegmentedControlItem value="first_touch">{t('marketing_automation.revenue.model.first', 'First-touch')}</SegmentedControlItem>
            <SegmentedControlItem value="last_touch">{t('marketing_automation.revenue.model.last', 'Last-touch')}</SegmentedControlItem>
            <SegmentedControlItem value="linear">{t('marketing_automation.revenue.model.linear', 'Linear')}</SegmentedControlItem>
          </SegmentedControl>
          <SegmentedControl value={stream} onValueChange={(value) => setStream(value as typeof stream)}>
            <SegmentedControlItem value="split">{t('marketing_automation.revenue.stream.split', 'Separated')}</SegmentedControlItem>
            <SegmentedControlItem value="orders">{t('marketing_automation.revenue.stream.orders', 'B2C Orders')}</SegmentedControlItem>
            <SegmentedControlItem value="deals">{t('marketing_automation.revenue.stream.deals', 'B2B Won Deals')}</SegmentedControlItem>
          </SegmentedControl>
          <SegmentedControl value={revenueMode} onValueChange={(value) => setRevenueMode(value as typeof revenueMode)}>
            <SegmentedControlItem value="net_paid">{t('marketing_automation.revenue.mode.net', 'True Net Paid')}</SegmentedControlItem>
            <SegmentedControlItem value="gross_placed">{t('marketing_automation.revenue.mode.gross', 'Gross Placed')}</SegmentedControlItem>
          </SegmentedControl>
          {data ? (<Tooltip>
              <TooltipTrigger asChild>
                <StatusBadge variant="neutral">{t('marketing_automation.revenue.baseCurrency', 'Base currency')}: {data.baseCurrency}</StatusBadge>
              </TooltipTrigger>
              <TooltipContent>
                {(data.fx ?? []).map((row) => (<div key={row.currency}>{row.currency}: {row.original.toFixed(2)} → {row.converted.toFixed(2)} {data.baseCurrency}{row.missing ? ` (${t('marketing_automation.revenue.fxMissing', 'Missing FX rate')})` : ''}</div>))}
              </TooltipContent>
            </Tooltip>) : null}
        </div>
        <Alert>
          <AlertDescription>{t('marketing_automation.revenue.splitHint', 'B2C orders and B2B won deals stay separate so the same customer is never counted twice.')}</AlertDescription>
        </Alert>
        {revenueMode === 'gross_placed' ? (<Alert status="warning"><AlertDescription>{t('marketing_automation.revenue.grossWarning', 'Gross placed does not subtract refunds. Use True Net Paid for the finance number.')}</AlertDescription></Alert>) : null}
        {failed ? (<ErrorMessage label={t('marketing_automation.revenue.loadFailed', 'Could not load revenue.')} action={<Button variant="outline" size="sm" onClick={() => { void load(); }}>{t('marketing_automation.runs.retry', 'Try again')}</Button>}/>) : null}
        {loading ? (<div className="grid gap-3 md:grid-cols-2"><Skeleton className="h-28"/><Skeleton className="h-28"/></div>) : data ? (<>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {stream !== 'deals' ? (<KpiCard title={t('marketing_automation.revenue.kpi.orders', 'B2C Orders · True Net Paid')} value={data.orders.netPaid} formatValue={(value) => `${value.toFixed(2)} ${data.baseCurrency}`}/>) : null}
              {stream !== 'orders' ? (<KpiCard title={t('marketing_automation.revenue.kpi.deals', 'B2B Won Deals')} value={data.deals.attributed} formatValue={(value) => `${value.toFixed(2)} ${data.baseCurrency}`}/>) : null}
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {t('marketing_automation.revenue.breakdown', 'Gross')} {data.orders.gross.toFixed(2)} → {t('marketing_automation.revenue.cancelled', 'Cancelled')} {data.orders.cancelled.toFixed(2)} → {t('marketing_automation.revenue.refunded', 'Refunds')} {data.orders.refunded.toFixed(2)} → {data.orders.netPaid.toFixed(2)}
            </p>
            {data.sources.length === 0 ? (<p className="mt-4 text-sm text-muted-foreground">{t('marketing_automation.revenue.empty', 'No attributed orders in this period. Check click tracking or widen the date range.')}</p>) : (<div className="mt-4">
                <DataTable columns={columns} data={data.sources} onRowClick={(row) => setDrawer(row)}/>
              </div>)}
          </>) : null}
        {drawer ? (<div className="fixed inset-0 z-40 flex justify-end bg-background/40">
            <div className="h-full w-[640px] max-w-full overflow-auto bg-card p-4 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-medium">{drawer.sourceId}</h2>
                <Button variant="outline" size="sm" onClick={() => setDrawer(null)}>{t('marketing_automation.revenue.close', 'Close')}</Button>
              </div>
              <p className="text-sm">{t('marketing_automation.revenue.column.revenue', 'True Net Paid')}: {drawer.revenue.toFixed(2)} {data?.baseCurrency}</p>
              <p className="text-sm text-muted-foreground">{t('marketing_automation.revenue.touchpoints', 'Touchpoints')} · {model}</p>
            </div>
          </div>) : null}
      </PageBody>
    </Page>);
}
