"use client";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { KpiCard, LineChart } from "@open-mercato/ui/backend/charts";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Button } from "@open-mercato/ui/primitives/button";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { DateRangePicker } from "@open-mercato/ui/primitives/date-range-picker";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher, readBrandContext } from "../../../components/BrandSwitcher.js";
import { RevenueWaterfallCard } from "../../../components/RevenueWaterfallCard.js";
type SourceRow = {
    sourceId: string;
    sourceType: string;
    sourceName?: string;
    conversions: number;
    revenue: number;
    rpr: number;
    stream: string;
};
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
    sources: SourceRow[];
    series?: Array<{
        day: string;
        orders: number;
        deals: number;
    }>;
    missingFxCount: number;
};
type Touchpoint = {
    channel: string;
    sourceName: string;
    occurredAt: string;
    weight: number;
    attributedShare: number;
};
type RangePreset = '7d' | '30d' | '90d' | 'custom';
function rangeFromPreset(preset: Exclude<RangePreset, 'custom'>): {
    from: Date;
    to: Date;
} {
    const to = new Date();
    const days = preset === '7d' ? 7 : preset === '90d' ? 90 : 30;
    return { from: new Date(to.getTime() - days * 86400000), to };
}
function CouponAttributionCard() {
    const t = useT();
    const [data, setData] = React.useState<{
        available?: boolean;
        baseCurrency?: string;
        issued?: number;
        redeemed?: number;
        redemptionRate?: number;
        trueNetRevenue?: number;
        effectivePromoCost?: number;
        aovWithCode?: number;
        aovWithoutCode?: number;
        averageRedeemHours?: number | null;
        campaigns?: Array<{
            campaignId: string;
            campaignName: string;
            issued: number;
            redeemed: number;
            redemptionRate: number;
            trueNetRevenue: number;
            aovWithCode: number;
            aovWithoutCode: number;
            averageRedeemHours: number | null;
        }>;
    } | null>(null);
    const [error, setError] = React.useState(false);
    React.useEffect(() => {
        void apiCall<NonNullable<typeof data>>('/api/marketing_automation/revenue/coupons').then((result) => {
            if (result.ok)
                setData(result.result ?? null);
            else
                setError(true);
        });
    }, []);
    if (error)
        return <ErrorMessage label={t('marketing_automation.revenue.coupons.error', 'Could not load coupon attribution.')}/>;
    if (!data || data.available === false)
        return null;
    if ((data.issued ?? 0) === 0) {
        return <p className="mt-4 text-sm text-muted-foreground">{t('marketing_automation.revenue.coupons.empty', 'No one-to-one codes issued in this period.')}</p>;
    }
    const currency = data.baseCurrency ?? 'PLN';
    const money = (value: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value);
    return (<div className="mt-6 space-y-3">
      <div className="grid gap-3 md:grid-cols-4">
        <KpiCard title={t('marketing_automation.revenue.coupons.issued', 'Issued 1:1 codes')} value={data.issued ?? 0}/>
        <KpiCard title={t('marketing_automation.revenue.coupons.redemptionRate', 'Redemption rate')} value={(data.redemptionRate ?? 0) * 100} formatValue={(value) => `${value.toFixed(1)}%`}/>
        <KpiCard title={t('marketing_automation.revenue.coupons.net', 'True net revenue')} value={data.trueNetRevenue ?? 0} formatValue={money}/>
        <KpiCard title={t('marketing_automation.revenue.coupons.effectivePromoCost', 'Effective promo cost')} value={(data.effectivePromoCost ?? 0) * 100} formatValue={(value) => `${value.toFixed(1)}%`}/>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <KpiCard title={t('marketing_automation.revenue.coupons.aovWith', 'AOV with code')} value={data.aovWithCode ?? 0} formatValue={money}/>
        <KpiCard title={t('marketing_automation.revenue.coupons.aovWithout', 'AOV without code')} value={data.aovWithoutCode ?? 0} formatValue={money}/>
        <KpiCard title={t('marketing_automation.revenue.coupons.redeemHours', 'Average redeem time (hours)')} value={data.averageRedeemHours ?? 0} formatValue={(value) => value.toFixed(1)}/>
      </div>
      <div className="overflow-auto rounded-md border border-border">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left">
              <th className="p-2">{t('marketing_automation.revenue.coupons.campaign', 'Campaign')}</th>
              <th className="p-2">{t('marketing_automation.revenue.coupons.issued', 'Issued 1:1 codes')}</th>
              <th className="p-2">{t('marketing_automation.revenue.coupons.redemptionRate', 'Redemption rate')}</th>
              <th className="p-2">{t('marketing_automation.revenue.coupons.net', 'True net revenue')}</th>
              <th className="p-2">{t('marketing_automation.revenue.coupons.aovWith', 'AOV with code')}</th>
              <th className="p-2">{t('marketing_automation.revenue.coupons.aovWithout', 'AOV without code')}</th>
              <th className="p-2">{t('marketing_automation.revenue.coupons.redeemHours', 'Average redeem time (hours)')}</th>
            </tr>
          </thead>
          <tbody>
            {(data.campaigns ?? []).map((row) => (<tr key={row.campaignId} className="border-b border-border">
                <td className="p-2">{row.campaignName}</td>
                <td className="p-2">{row.issued}</td>
                <td className="p-2">{(row.redemptionRate * 100).toFixed(1)}%</td>
                <td className="p-2">{money(row.trueNetRevenue)}</td>
                <td className="p-2">{money(row.aovWithCode)}</td>
                <td className="p-2">{money(row.aovWithoutCode)}</td>
                <td className="p-2">{row.averageRedeemHours == null ? '—' : row.averageRedeemHours.toFixed(1)}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </div>);
}
export default function MarketingRevenuePage() {
    const t = useT();
    const scopeVersion = useOrganizationScopeVersion();
    const [model, setModel] = React.useState<'first_touch' | 'last_touch' | 'linear'>('last_touch');
    const [stream, setStream] = React.useState<'split' | 'orders' | 'deals'>('split');
    const [revenueMode, setRevenueMode] = React.useState<'net_paid' | 'gross_placed'>('net_paid');
    const [preset, setPreset] = React.useState<RangePreset>('30d');
    const [range, setRange] = React.useState(() => rangeFromPreset('30d'));
    const [data, setData] = React.useState<RevenueResponse | null>(null);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);
    const [drawer, setDrawer] = React.useState<SourceRow | null>(null);
    const [touchpoints, setTouchpoints] = React.useState<Touchpoint[]>([]);
    const load = React.useCallback(async () => {
        setLoading(true);
        setFailed(false);
        const params = new URLSearchParams({
            model,
            stream,
            revenueMode,
            from: range.from.toISOString(),
            to: range.to.toISOString(),
        });
        const channel = readBrandContext();
        if (channel)
            params.set('salesChannelId', channel);
        const result = await apiCall<RevenueResponse>(`/api/marketing_automation/analytics/revenue?${params.toString()}`);
        if (result.ok && result.result)
            setData(result.result);
        else
            setFailed(true);
        setLoading(false);
    }, [model, stream, revenueMode, range.from, range.to]);
    React.useEffect(() => { void load(); }, [load, scopeVersion]);
    const openDrawer = async (row: SourceRow) => {
        setDrawer(row);
        setTouchpoints([]);
        const params = new URLSearchParams({
            model,
            stream,
            revenueMode,
            from: range.from.toISOString(),
            to: range.to.toISOString(),
        });
        const result = await apiCall<{
            touchpoints?: Touchpoint[];
        }>(`/api/marketing_automation/analytics/revenue/${row.sourceType}/${row.sourceId}/details?${params.toString()}`);
        if (result.ok)
            setTouchpoints(result.result?.touchpoints ?? []);
    };
    const revenueLabel = revenueMode === 'gross_placed'
        ? t('marketing_automation.revenue.mode.gross', 'Gross Placed')
        : t('marketing_automation.revenue.mode.net', 'True Net Paid');
    const columns: ColumnDef<SourceRow>[] = [
        { id: 'source', header: t('marketing_automation.revenue.column.source', 'Source'), cell: ({ row }) => row.original.sourceName ?? row.original.sourceId },
        { id: 'type', header: t('marketing_automation.revenue.column.type', 'Type'), cell: ({ row }) => row.original.stream === 'deals' ? t('marketing_automation.revenue.b2b', 'B2B Deal') : t('marketing_automation.revenue.b2c', 'Journey') },
        { id: 'conv', header: t('marketing_automation.revenue.column.conversions', 'Conversions'), cell: ({ row }) => row.original.conversions.toFixed(1) },
        { id: 'rev', header: revenueLabel, cell: ({ row }) => `${row.original.revenue.toFixed(2)} ${data?.baseCurrency ?? ''}` },
        { id: 'rpr', header: t('marketing_automation.revenue.column.rpr', 'RPR'), cell: ({ row }) => row.original.rpr.toFixed(2) },
    ];
    return (<Page>
      <PageBody>
        <BrandSwitcher onChange={() => { void load(); }}/>
        <MarketingSubNav items={OVERVIEW_TABS}/>
        <SectionHeader title={t('marketing_automation.revenue.title', 'Revenue and ROI')}/>
        <TooltipProvider>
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
            <SegmentedControl value={preset} onValueChange={(value) => {
            const next = value as RangePreset;
            setPreset(next);
            if (next !== 'custom')
                setRange(rangeFromPreset(next));
        }}>
              <SegmentedControlItem value="7d">{t('marketing_automation.revenue.range.7d', '7 days')}</SegmentedControlItem>
              <SegmentedControlItem value="30d">{t('marketing_automation.revenue.range.30d', '30 days')}</SegmentedControlItem>
              <SegmentedControlItem value="90d">{t('marketing_automation.revenue.range.90d', '90 days')}</SegmentedControlItem>
              <SegmentedControlItem value="custom">{t('marketing_automation.revenue.range.custom', 'Custom')}</SegmentedControlItem>
            </SegmentedControl>
            {preset === 'custom' ? (<DateRangePicker value={{ start: range.from, end: range.to }} onChange={(value) => {
                if (!value)
                    return;
                setRange({ from: value.start, to: value.end });
            }} aria-label={t('marketing_automation.revenue.range.custom', 'Custom')}/>) : null}
            {data ? (<Tooltip>
                <TooltipTrigger asChild>
                  <StatusBadge variant="neutral">{t('marketing_automation.revenue.baseCurrency', 'Base currency')}: {data.baseCurrency}</StatusBadge>
                </TooltipTrigger>
                <TooltipContent>
                  {(data.fx ?? []).map((row) => (<div key={row.currency}>{row.currency}: {row.original.toFixed(2)} → {row.converted.toFixed(2)} {data.baseCurrency}{row.missing ? ` (${t('marketing_automation.revenue.fxMissing', 'Missing FX rate')})` : ''}</div>))}
                </TooltipContent>
              </Tooltip>) : null}
          </div>
        </TooltipProvider>
        <Alert>
          <AlertDescription>{t('marketing_automation.revenue.splitHint', 'B2C orders and B2B won deals stay separate so the same customer is never counted twice.')}</AlertDescription>
        </Alert>
        {revenueMode === 'gross_placed' ? (<Alert status="warning"><AlertDescription>{t('marketing_automation.revenue.grossWarning', 'Gross placed does not subtract refunds. Use True Net Paid for the finance number.')}</AlertDescription></Alert>) : null}
        {(data?.missingFxCount ?? 0) > 0 ? (<Alert status="warning">
            <AlertDescription>
              {t('marketing_automation.revenue.missingFxBanner', 'Some amounts have no exchange rate and are excluded from the converted totals. Add the missing rates before treating these figures as finance numbers.')}
              {' '}({data?.missingFxCount})
            </AlertDescription>
          </Alert>) : null}
        {failed ? (<ErrorMessage label={t('marketing_automation.revenue.loadFailed', 'Could not load revenue.')} action={<Button variant="outline" size="sm" onClick={() => { void load(); }}>{t('marketing_automation.runs.retry', 'Try again')}</Button>}/>) : null}
        {loading ? (<div className="grid gap-3 md:grid-cols-2"><Skeleton className="h-28"/><Skeleton className="h-28"/></div>) : data ? (<>
            <div className="mt-4 grid gap-3 md:grid-cols-2">
              {stream !== 'deals' ? (<KpiCard title={revenueMode === 'gross_placed'
                    ? t('marketing_automation.revenue.kpi.ordersGross', 'B2C Orders · Gross Placed')
                    : t('marketing_automation.revenue.kpi.orders', 'B2C Orders · True Net Paid')} value={revenueMode === 'gross_placed' ? data.orders.gross : data.orders.netPaid} formatValue={(value) => `${value.toFixed(2)} ${data.baseCurrency}`}/>) : null}
              {stream !== 'orders' ? (<KpiCard title={t('marketing_automation.revenue.kpi.deals', 'B2B Won Deals')} value={data.deals.attributed} formatValue={(value) => `${value.toFixed(2)} ${data.baseCurrency}`}/>) : null}
            </div>
            <CouponAttributionCard />
            <RevenueWaterfallCard />
            <p className="mt-2 text-sm text-muted-foreground">
              {t('marketing_automation.revenue.breakdown', 'Gross')} {data.orders.gross.toFixed(2)} → {t('marketing_automation.revenue.cancelled', 'Cancelled')} {data.orders.cancelled.toFixed(2)} → {t('marketing_automation.revenue.refunded', 'Refunds')} {data.orders.refunded.toFixed(2)} → {data.orders.netPaid.toFixed(2)}
            </p>
            <div className="mt-4">
              <LineChart title={t('marketing_automation.revenue.trend', 'Revenue trend')} data={(data.series ?? []).map((row) => ({ day: row.day, orders: row.orders, deals: row.deals }))} index="day" categories={stream === 'deals' ? ['deals'] : stream === 'orders' ? ['orders'] : ['orders', 'deals']} categoryLabels={{
                orders: t('marketing_automation.revenue.stream.orders', 'B2C Orders'),
                deals: t('marketing_automation.revenue.stream.deals', 'B2B Won Deals'),
            }} emptyMessage={t('marketing_automation.revenue.empty', 'No attributed orders in this period. Check click tracking or widen the date range.')}/>
            </div>
            {data.sources.length === 0 ? (<p className="mt-4 text-sm text-muted-foreground">{t('marketing_automation.revenue.empty', 'No attributed orders in this period. Check click tracking or widen the date range.')}</p>) : (<div className="mt-4">
                <DataTable columns={columns} data={data.sources} onRowClick={(row) => { void openDrawer(row); }}/>
              </div>)}
          </>) : null}
        {drawer ? (<div className="fixed inset-0 z-40 flex justify-end bg-background/40">
            <div className="h-full w-[640px] max-w-full overflow-auto bg-card p-4 shadow-xl">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-medium">{drawer.sourceName ?? drawer.sourceId}</h2>
                <Button variant="outline" size="sm" onClick={() => setDrawer(null)}>{t('marketing_automation.revenue.close', 'Close')}</Button>
              </div>
              <p className="text-sm">{revenueLabel}: {drawer.revenue.toFixed(2)} {data?.baseCurrency}</p>
              <p className="text-sm text-muted-foreground">{t('marketing_automation.revenue.touchpoints', 'Touchpoints')} · {model}</p>
              <ul className="mt-3 space-y-2 text-sm">
                {touchpoints.map((touch) => (<li key={`${touch.occurredAt}-${touch.attributedShare}`} className="rounded-md border border-border p-2">
                    <div>{touch.sourceName} · {touch.channel}</div>
                    <div className="text-muted-foreground">{new Date(touch.occurredAt).toLocaleString()}</div>
                    <div>{t('marketing_automation.revenue.touchWeight', 'Weight')} {touch.weight.toFixed(2)} · {t('marketing_automation.revenue.touchShare', 'Attributed share')} {touch.attributedShare.toFixed(2)}</div>
                  </li>))}
              </ul>
            </div>
          </div>) : null}
      </PageBody>
    </Page>);
}
