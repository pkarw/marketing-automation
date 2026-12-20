"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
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
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useOrganizationScopeVersion } from "@open-mercato/shared/lib/frontend/useOrganizationScope";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher, readBrandContext } from "../../../components/BrandSwitcher.js";
import { RevenueWaterfallCard } from "../../../components/RevenueWaterfallCard.js";
function rangeFromPreset(preset) {
    const to = new Date();
    const days = preset === '7d' ? 7 : preset === '90d' ? 90 : 30;
    return { from: new Date(to.getTime() - days * 86400000), to };
}
function CouponAttributionCard() {
    const t = useT();
    const [data, setData] = React.useState(null);
    const [error, setError] = React.useState(false);
    React.useEffect(() => {
        void apiCall('/api/marketing_automation/revenue/coupons').then((result) => {
            if (result.ok)
                setData(result.result ?? null);
            else
                setError(true);
        });
    }, []);
    if (error)
        return _jsx(ErrorMessage, { label: t('marketing_automation.revenue.coupons.error', 'Could not load coupon attribution.') });
    if (!data || data.available === false)
        return null;
    if ((data.issued ?? 0) === 0) {
        return _jsx("p", { className: "mt-4 text-sm text-muted-foreground", children: t('marketing_automation.revenue.coupons.empty', 'No one-to-one codes issued in this period.') });
    }
    const currency = data.baseCurrency ?? 'PLN';
    const money = (value) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(value);
    return (_jsxs("div", { className: "mt-6 space-y-3", children: [_jsxs("div", { className: "grid gap-3 md:grid-cols-4", children: [_jsx(KpiCard, { title: t('marketing_automation.revenue.coupons.issued', 'Issued 1:1 codes'), value: data.issued ?? 0 }), _jsx(KpiCard, { title: t('marketing_automation.revenue.coupons.redemptionRate', 'Redemption rate'), value: (data.redemptionRate ?? 0) * 100, formatValue: (value) => `${value.toFixed(1)}%` }), _jsx(KpiCard, { title: t('marketing_automation.revenue.coupons.net', 'True net revenue'), value: data.trueNetRevenue ?? 0, formatValue: money }), _jsx(KpiCard, { title: t('marketing_automation.revenue.coupons.effectivePromoCost', 'Effective promo cost'), value: (data.effectivePromoCost ?? 0) * 100, formatValue: (value) => `${value.toFixed(1)}%` })] }), _jsxs("div", { className: "grid gap-3 md:grid-cols-3", children: [_jsx(KpiCard, { title: t('marketing_automation.revenue.coupons.aovWith', 'AOV with code'), value: data.aovWithCode ?? 0, formatValue: money }), _jsx(KpiCard, { title: t('marketing_automation.revenue.coupons.aovWithout', 'AOV without code'), value: data.aovWithoutCode ?? 0, formatValue: money }), _jsx(KpiCard, { title: t('marketing_automation.revenue.coupons.redeemHours', 'Average redeem time (hours)'), value: data.averageRedeemHours ?? 0, formatValue: (value) => value.toFixed(1) })] }), _jsx("div", { className: "overflow-auto rounded-md border border-border", children: _jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { children: _jsxs("tr", { className: "border-b border-border text-left", children: [_jsx("th", { className: "p-2", children: t('marketing_automation.revenue.coupons.campaign', 'Campaign') }), _jsx("th", { className: "p-2", children: t('marketing_automation.revenue.coupons.issued', 'Issued 1:1 codes') }), _jsx("th", { className: "p-2", children: t('marketing_automation.revenue.coupons.redemptionRate', 'Redemption rate') }), _jsx("th", { className: "p-2", children: t('marketing_automation.revenue.coupons.net', 'True net revenue') }), _jsx("th", { className: "p-2", children: t('marketing_automation.revenue.coupons.aovWith', 'AOV with code') }), _jsx("th", { className: "p-2", children: t('marketing_automation.revenue.coupons.aovWithout', 'AOV without code') }), _jsx("th", { className: "p-2", children: t('marketing_automation.revenue.coupons.redeemHours', 'Average redeem time (hours)') })] }) }), _jsx("tbody", { children: (data.campaigns ?? []).map((row) => (_jsxs("tr", { className: "border-b border-border", children: [_jsx("td", { className: "p-2", children: row.campaignName }), _jsx("td", { className: "p-2", children: row.issued }), _jsxs("td", { className: "p-2", children: [(row.redemptionRate * 100).toFixed(1), "%"] }), _jsx("td", { className: "p-2", children: money(row.trueNetRevenue) }), _jsx("td", { className: "p-2", children: money(row.aovWithCode) }), _jsx("td", { className: "p-2", children: money(row.aovWithoutCode) }), _jsx("td", { className: "p-2", children: row.averageRedeemHours == null ? '—' : row.averageRedeemHours.toFixed(1) })] }, row.campaignId))) })] }) })] }));
}
export default function MarketingRevenuePage() {
    const t = useT();
    const scopeVersion = useOrganizationScopeVersion();
    const [model, setModel] = React.useState('last_touch');
    const [stream, setStream] = React.useState('split');
    const [revenueMode, setRevenueMode] = React.useState('net_paid');
    const [preset, setPreset] = React.useState('30d');
    const [range, setRange] = React.useState(() => rangeFromPreset('30d'));
    const [data, setData] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [failed, setFailed] = React.useState(false);
    const [drawer, setDrawer] = React.useState(null);
    const [touchpoints, setTouchpoints] = React.useState([]);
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
        const result = await apiCall(`/api/marketing_automation/analytics/revenue?${params.toString()}`);
        if (result.ok && result.result)
            setData(result.result);
        else
            setFailed(true);
        setLoading(false);
    }, [model, stream, revenueMode, range.from, range.to]);
    React.useEffect(() => { void load(); }, [load, scopeVersion]);
    const openDrawer = async (row) => {
        setDrawer(row);
        setTouchpoints([]);
        const params = new URLSearchParams({
            model,
            stream,
            revenueMode,
            from: range.from.toISOString(),
            to: range.to.toISOString(),
        });
        const result = await apiCall(`/api/marketing_automation/analytics/revenue/${row.sourceType}/${row.sourceId}/details?${params.toString()}`);
        if (result.ok)
            setTouchpoints(result.result?.touchpoints ?? []);
    };
    const revenueLabel = revenueMode === 'gross_placed'
        ? t('marketing_automation.revenue.mode.gross', 'Gross Placed')
        : t('marketing_automation.revenue.mode.net', 'True Net Paid');
    const columns = [
        { id: 'source', header: t('marketing_automation.revenue.column.source', 'Source'), cell: ({ row }) => row.original.sourceName ?? row.original.sourceId },
        { id: 'type', header: t('marketing_automation.revenue.column.type', 'Type'), cell: ({ row }) => row.original.stream === 'deals' ? t('marketing_automation.revenue.b2b', 'B2B Deal') : t('marketing_automation.revenue.b2c', 'Journey') },
        { id: 'conv', header: t('marketing_automation.revenue.column.conversions', 'Conversions'), cell: ({ row }) => row.original.conversions.toFixed(1) },
        { id: 'rev', header: revenueLabel, cell: ({ row }) => `${row.original.revenue.toFixed(2)} ${data?.baseCurrency ?? ''}` },
        { id: 'rpr', header: t('marketing_automation.revenue.column.rpr', 'RPR'), cell: ({ row }) => row.original.rpr.toFixed(2) },
    ];
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(BrandSwitcher, { onChange: () => { void load(); } }), _jsx(MarketingSubNav, { items: OVERVIEW_TABS }), _jsx(SectionHeader, { title: t('marketing_automation.revenue.title', 'Revenue and ROI') }), _jsx(TooltipProvider, { children: _jsxs("div", { className: "mb-4 flex flex-wrap items-center gap-3", children: [_jsxs(SegmentedControl, { value: model, onValueChange: (value) => setModel(value), children: [_jsx(SegmentedControlItem, { value: "first_touch", children: t('marketing_automation.revenue.model.first', 'First-touch') }), _jsx(SegmentedControlItem, { value: "last_touch", children: t('marketing_automation.revenue.model.last', 'Last-touch') }), _jsx(SegmentedControlItem, { value: "linear", children: t('marketing_automation.revenue.model.linear', 'Linear') })] }), _jsxs(SegmentedControl, { value: stream, onValueChange: (value) => setStream(value), children: [_jsx(SegmentedControlItem, { value: "split", children: t('marketing_automation.revenue.stream.split', 'Separated') }), _jsx(SegmentedControlItem, { value: "orders", children: t('marketing_automation.revenue.stream.orders', 'B2C Orders') }), _jsx(SegmentedControlItem, { value: "deals", children: t('marketing_automation.revenue.stream.deals', 'B2B Won Deals') })] }), _jsxs(SegmentedControl, { value: revenueMode, onValueChange: (value) => setRevenueMode(value), children: [_jsx(SegmentedControlItem, { value: "net_paid", children: t('marketing_automation.revenue.mode.net', 'True Net Paid') }), _jsx(SegmentedControlItem, { value: "gross_placed", children: t('marketing_automation.revenue.mode.gross', 'Gross Placed') })] }), _jsxs(SegmentedControl, { value: preset, onValueChange: (value) => {
                                    const next = value;
                                    setPreset(next);
                                    if (next !== 'custom')
                                        setRange(rangeFromPreset(next));
                                }, children: [_jsx(SegmentedControlItem, { value: "7d", children: t('marketing_automation.revenue.range.7d', '7 days') }), _jsx(SegmentedControlItem, { value: "30d", children: t('marketing_automation.revenue.range.30d', '30 days') }), _jsx(SegmentedControlItem, { value: "90d", children: t('marketing_automation.revenue.range.90d', '90 days') }), _jsx(SegmentedControlItem, { value: "custom", children: t('marketing_automation.revenue.range.custom', 'Custom') })] }), preset === 'custom' ? (_jsx(DateRangePicker, { value: { start: range.from, end: range.to }, onChange: (value) => {
                                    if (!value)
                                        return;
                                    setRange({ from: value.start, to: value.end });
                                }, "aria-label": t('marketing_automation.revenue.range.custom', 'Custom') })) : null, data ? (_jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsxs(StatusBadge, { variant: "neutral", children: [t('marketing_automation.revenue.baseCurrency', 'Base currency'), ": ", data.baseCurrency] }) }), _jsx(TooltipContent, { children: (data.fx ?? []).map((row) => (_jsxs("div", { children: [row.currency, ": ", row.original.toFixed(2), " \u2192 ", row.converted.toFixed(2), " ", data.baseCurrency, row.missing ? ` (${t('marketing_automation.revenue.fxMissing', 'Missing FX rate')})` : ''] }, row.currency))) })] })) : null] }) }), _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.revenue.splitHint', 'B2C orders and B2B won deals stay separate so the same customer is never counted twice.') }) }), revenueMode === 'gross_placed' ? (_jsx(Alert, { status: "warning", children: _jsx(AlertDescription, { children: t('marketing_automation.revenue.grossWarning', 'Gross placed does not subtract refunds. Use True Net Paid for the finance number.') }) })) : null, (data?.missingFxCount ?? 0) > 0 ? (_jsx(Alert, { status: "warning", children: _jsxs(AlertDescription, { children: [t('marketing_automation.revenue.missingFxBanner', 'Some amounts have no exchange rate and are excluded from the converted totals. Add the missing rates before treating these figures as finance numbers.'), ' ', "(", data?.missingFxCount, ")"] }) })) : null, failed ? (_jsx(ErrorMessage, { label: t('marketing_automation.revenue.loadFailed', 'Could not load revenue.'), action: _jsx(Button, { variant: "outline", size: "sm", onClick: () => { void load(); }, children: t('marketing_automation.runs.retry', 'Try again') }) })) : null, loading ? (_jsxs("div", { className: "grid gap-3 md:grid-cols-2", children: [_jsx(Skeleton, { className: "h-28" }), _jsx(Skeleton, { className: "h-28" })] })) : data ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "mt-4 grid gap-3 md:grid-cols-2", children: [stream !== 'deals' ? (_jsx(KpiCard, { title: revenueMode === 'gross_placed'
                                        ? t('marketing_automation.revenue.kpi.ordersGross', 'B2C Orders · Gross Placed')
                                        : t('marketing_automation.revenue.kpi.orders', 'B2C Orders · True Net Paid'), value: revenueMode === 'gross_placed' ? data.orders.gross : data.orders.netPaid, formatValue: (value) => `${value.toFixed(2)} ${data.baseCurrency}` })) : null, stream !== 'orders' ? (_jsx(KpiCard, { title: t('marketing_automation.revenue.kpi.deals', 'B2B Won Deals'), value: data.deals.attributed, formatValue: (value) => `${value.toFixed(2)} ${data.baseCurrency}` })) : null] }), _jsx(CouponAttributionCard, {}), _jsx(RevenueWaterfallCard, {}), _jsxs("p", { className: "mt-2 text-sm text-muted-foreground", children: [t('marketing_automation.revenue.breakdown', 'Gross'), " ", data.orders.gross.toFixed(2), " \u2192 ", t('marketing_automation.revenue.cancelled', 'Cancelled'), " ", data.orders.cancelled.toFixed(2), " \u2192 ", t('marketing_automation.revenue.refunded', 'Refunds'), " ", data.orders.refunded.toFixed(2), " \u2192 ", data.orders.netPaid.toFixed(2)] }), _jsx("div", { className: "mt-4", children: _jsx(LineChart, { title: t('marketing_automation.revenue.trend', 'Revenue trend'), data: (data.series ?? []).map((row) => ({ day: row.day, orders: row.orders, deals: row.deals })), index: "day", categories: stream === 'deals' ? ['deals'] : stream === 'orders' ? ['orders'] : ['orders', 'deals'], categoryLabels: {
                                    orders: t('marketing_automation.revenue.stream.orders', 'B2C Orders'),
                                    deals: t('marketing_automation.revenue.stream.deals', 'B2B Won Deals'),
                                }, emptyMessage: t('marketing_automation.revenue.empty', 'No attributed orders in this period. Check click tracking or widen the date range.') }) }), data.sources.length === 0 ? (_jsx("p", { className: "mt-4 text-sm text-muted-foreground", children: t('marketing_automation.revenue.empty', 'No attributed orders in this period. Check click tracking or widen the date range.') })) : (_jsx("div", { className: "mt-4", children: _jsx(DataTable, { columns: columns, data: data.sources, onRowClick: (row) => { void openDrawer(row); } }) }))] })) : null, drawer ? (_jsx("div", { className: "fixed inset-0 z-40 flex justify-end bg-background/40", children: _jsxs("div", { className: "h-full w-[640px] max-w-full overflow-auto bg-card p-4 shadow-xl", children: [_jsxs("div", { className: "mb-3 flex items-center justify-between", children: [_jsx("h2", { className: "text-base font-medium", children: drawer.sourceName ?? drawer.sourceId }), _jsx(Button, { variant: "outline", size: "sm", onClick: () => setDrawer(null), children: t('marketing_automation.revenue.close', 'Close') })] }), _jsxs("p", { className: "text-sm", children: [revenueLabel, ": ", drawer.revenue.toFixed(2), " ", data?.baseCurrency] }), _jsxs("p", { className: "text-sm text-muted-foreground", children: [t('marketing_automation.revenue.touchpoints', 'Touchpoints'), " \u00B7 ", model] }), _jsx("ul", { className: "mt-3 space-y-2 text-sm", children: touchpoints.map((touch) => (_jsxs("li", { className: "rounded-md border border-border p-2", children: [_jsxs("div", { children: [touch.sourceName, " \u00B7 ", touch.channel] }), _jsx("div", { className: "text-muted-foreground", children: new Date(touch.occurredAt).toLocaleString() }), _jsxs("div", { children: [t('marketing_automation.revenue.touchWeight', 'Weight'), " ", touch.weight.toFixed(2), " \u00B7 ", t('marketing_automation.revenue.touchShare', 'Attributed share'), " ", touch.attributedShare.toFixed(2)] })] }, `${touch.occurredAt}-${touch.attributedShare}`))) })] }) })) : null] }) }));
}
