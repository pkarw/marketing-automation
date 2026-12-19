"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { KpiCard, BarChart } from "@open-mercato/ui/backend/charts";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { Button } from "@open-mercato/ui/primitives/button";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Label } from "@open-mercato/ui/primitives/label";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../../components/MarketingSubNav.js";
import { BrandSwitcher, readBrandContext } from "../../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../../components/useMarketingMutation.js";
function heatColor(rate) {
    if (rate == null)
        return 'bg-muted text-foreground';
    if (rate >= 0.4)
        return 'bg-indigo-700 text-white';
    if (rate >= 0.25)
        return 'bg-indigo-500 text-white';
    if (rate >= 0.15)
        return 'bg-indigo-300 text-foreground';
    return 'bg-indigo-100 text-foreground';
}
export default function PredictivePage() {
    const t = useT();
    const runMutation = useMarketingMutation('predictive');
    const [tab, setTab] = React.useState('cohorts');
    const [groupBy, setGroupBy] = React.useState('month');
    const [metric, setMetric] = React.useState('rate');
    const [cohorts, setCohorts] = React.useState([]);
    const [predictive, setPredictive] = React.useState(null);
    const [sto, setSto] = React.useState(null);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(false);
    const load = React.useCallback(async () => {
        setLoading(true);
        setError(false);
        const channel = readBrandContext();
        const qs = `groupBy=${groupBy}${channel ? `&salesChannelId=${encodeURIComponent(channel)}` : ''}`;
        const [c, p, s] = await Promise.all([
            apiCall(`/api/marketing_automation/analytics/cohorts?${qs}`),
            apiCall('/api/marketing_automation/analytics/predictive'),
            apiCall('/api/marketing_automation/analytics/sto'),
        ]);
        if (!c.ok || !p.ok || !s.ok)
            setError(true);
        setCohorts(c.result?.rows ?? []);
        setPredictive(p.result ?? null);
        setSto(s.result ?? null);
        setLoading(false);
    }, [groupBy]);
    React.useEffect(() => { void load(); }, [load]);
    const createSegment = async (name) => {
        await runMutation(() => apiCall('/api/marketing_automation/segments', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ name, definition: { operator: 'AND', rules: [] } }),
        }));
    };
    const createWinBackDraft = async (subjectEntityId) => {
        await runMutation(() => apiCall('/api/marketing_automation/campaigns', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                name: t('marketing_automation.predictive.winBackDraft', 'Win-back draft'),
                description: `Win-back draft for ${subjectEntityId}`,
            }),
        }));
    };
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const heatmap = sto?.heatmap ?? [];
    const heatMax = Math.max(1, ...heatmap.map((cell) => cell.count));
    const cellCount = (mondayIndex, hour) => {
        const jsDow = (mondayIndex + 1) % 7;
        return heatmap.find((cell) => cell.dow === jsDow && cell.hour === hour)?.count ?? 0;
    };
    return (_jsx(Page, { children: _jsx(PageBody, { children: _jsxs(TooltipProvider, { children: [_jsx(BrandSwitcher, { onChange: () => { void load(); } }), _jsx(MarketingSubNav, { items: OVERVIEW_TABS }), _jsx(SectionHeader, { title: t('marketing_automation.predictive.title', 'Cohorts and prediction') }), _jsxs(SegmentedControl, { value: tab, onValueChange: (value) => setTab(value), children: [_jsx(SegmentedControlItem, { value: "cohorts", children: t('marketing_automation.predictive.cohorts.title', 'Retention cohorts') }), _jsx(SegmentedControlItem, { value: "predictive", children: t('marketing_automation.predictive.tab', 'LTV and churn') }), _jsx(SegmentedControlItem, { value: "sto", children: t('marketing_automation.sto.tab', 'Explainable STO') })] }), loading ? _jsx(Skeleton, { className: "mt-4 h-40 w-full" }) : null, error ? _jsx(ErrorMessage, { label: t('marketing_automation.predictive.error', 'Could not load analytics.') }) : null, tab === 'cohorts' && !loading ? (_jsxs("div", { className: "mt-4 space-y-3", children: [_jsxs("div", { className: "flex flex-wrap gap-3", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.predictive.cohorts.groupBy', 'Group by') }), _jsxs(Select, { value: groupBy, onValueChange: setGroupBy, children: [_jsx(SelectTrigger, { className: "w-56", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "month", children: t('marketing_automation.predictive.cohorts.month', 'Acquisition month') }), _jsx(SelectItem, { value: "source", children: t('marketing_automation.predictive.cohorts.source', 'Acquisition source') }), _jsx(SelectItem, { value: "campaign", children: t('marketing_automation.predictive.cohorts.campaign', 'First campaign') }), _jsx(SelectItem, { value: "channel", children: t('marketing_automation.predictive.cohorts.channel', 'Brand') })] })] })] }), _jsxs(SegmentedControl, { value: metric, onValueChange: (value) => setMetric(value), children: [_jsx(SegmentedControlItem, { value: "rate", children: t('marketing_automation.predictive.cohorts.rate', 'Retention %') }), _jsx(SegmentedControlItem, { value: "revenue", children: t('marketing_automation.predictive.cohorts.revenue', 'Net revenue') })] })] }), _jsx("div", { className: "overflow-x-auto", children: _jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "p-2 text-left", children: t('marketing_automation.predictive.cohorts.cohort', 'Cohort') }), _jsx("th", { className: "p-2", children: t('marketing_automation.predictive.cohorts.customers', 'Customers') }), [30, 60, 90, 180].map((days) => _jsxs("th", { className: "p-2", children: [days, "d"] }, days))] }) }), _jsx("tbody", { children: cohorts.map((row) => (_jsxs("tr", { children: [_jsx("td", { className: "p-2", children: row.key }), _jsx("td", { className: "p-2 text-center", children: row.customers }), row.windows.map((cell) => (_jsx("td", { className: "p-1", children: _jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsxs("button", { type: "button", className: `w-full rounded-md p-2 text-center ${heatColor(cell.rate)} ${cell.inProgress ? 'border border-dashed border-border' : ''}`, onClick: () => { void createSegment(`${row.key} ${cell.days}d`); }, children: [metric === 'rate'
                                                                                ? `${Math.round((cell.rate ?? 0) * 100)}% (${cell.retained})`
                                                                                : `${cell.revenue}`, cell.inProgress ? ` ${t('marketing_automation.predictive.cohorts.inProgress', '(in progress)')}` : ''] }) }), _jsx(TooltipContent, { children: t('marketing_automation.predictive.cohorts.create_segment', 'Create a segment from this cohort') })] }) }, cell.days)))] }, row.key))) })] }) })] })) : null, tab === 'predictive' && !loading ? (_jsx("div", { className: "mt-4 space-y-4", children: predictive?.collecting ? (_jsxs("div", { className: "rounded-lg border border-border p-4", children: [_jsx(StatusBadge, { variant: "warning", children: t('marketing_automation.predictive.collecting', 'Collecting data') }), _jsxs("p", { className: "mt-2 text-sm", children: [predictive.buyerCount ?? 0, " / ", predictive.threshold ?? 20] }), _jsx(Progress, { value: Math.min(100, ((predictive.buyerCount ?? 0) / (predictive.threshold ?? 20)) * 100) })] })) : (_jsxs(_Fragment, { children: [_jsxs("div", { className: "grid gap-3 md:grid-cols-3", children: [_jsx(KpiCard, { title: t('marketing_automation.predictive.highChurn', 'High churn risk'), value: predictive?.highChurn ?? 0 }), _jsx(KpiCard, { title: t('marketing_automation.predictive.ltv', 'Projected 12-month LTV'), value: predictive?.atRiskLtv ?? 0 }), _jsx(KpiCard, { title: t('marketing_automation.predictive.nextOrder', 'Expected orders in 14 days'), value: predictive?.nextOrder14d ?? 0 })] }), _jsx(BarChart, { data: Object.entries(predictive?.ltvTiers ?? {}).map(([tier, count]) => ({ tier, count })), index: "tier", categories: ['count'], categoryLabels: { count: t('marketing_automation.predictive.contacts', 'Contacts') } }), _jsxs("div", { className: "flex gap-2", children: [_jsx(Button, { onClick: () => { void createSegment(t('marketing_automation.predictive.highChurnSegment', 'High churn risk')); }, children: t('marketing_automation.predictive.createHighChurn', 'Create high-churn segment') }), _jsx(Button, { variant: "outline", onClick: () => { void createSegment(t('marketing_automation.predictive.replenishment', 'Replenishment')); }, children: t('marketing_automation.predictive.createReplenishment', 'Create replenishment segment') })] }), _jsx("div", { className: "overflow-x-auto rounded-lg border border-border", children: _jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { className: "p-2 text-left", children: t('marketing_automation.predictive.atRisk', 'At-risk contacts') }), _jsx("th", { className: "p-2 text-left", children: t('marketing_automation.predictive.why', 'Why?') }), _jsx("th", { className: "p-2 text-left", children: t('marketing_automation.predictive.ltv', 'Projected 12-month LTV') }), _jsx("th", { className: "p-2" })] }) }), _jsx("tbody", { children: (predictive?.contacts ?? []).map((row) => (_jsxs("tr", { className: "border-t border-border", children: [_jsx("td", { className: "p-2", children: row.churnRisk }), _jsx("td", { className: "p-2", children: _jsx("ul", { className: "list-disc pl-4", children: (row.why ?? []).map((reason) => _jsx("li", { children: reason }, reason)) }) }), _jsx("td", { className: "p-2", children: row.projectedLtv ?? '—' }), _jsx("td", { className: "p-2", children: _jsx(Button, { size: "sm", variant: "outline", onClick: () => { void createWinBackDraft(row.subjectEntityId); }, children: t('marketing_automation.predictive.winBackDraft', 'Win-back draft') }) })] }, row.subjectEntityId))) })] }) })] })) })) : null, tab === 'sto' && !loading ? (_jsxs("div", { className: "mt-4 space-y-3", children: [_jsx("p", { className: "text-sm", children: sto?.explanation?.explanation }), _jsxs("p", { className: "text-sm", children: [t('marketing_automation.sto.mpp_filtered_count', 'Apple MPP opens filtered'), ": ", sto?.filteredMppOpens ?? sto?.explanation?.filteredMppOpens ?? 0] }), _jsx("div", { className: "overflow-x-auto", children: _jsxs("div", { className: "inline-grid min-w-[720px] gap-0.5", style: { gridTemplateColumns: '3rem repeat(24, minmax(1.4rem, 1fr))' }, children: [_jsx("div", {}), Array.from({ length: 24 }, (_, hour) => (_jsx("div", { className: "text-center text-[10px] text-muted-foreground", children: String(hour).padStart(2, '0') }, `h-${hour}`))), days.map((label, index) => (_jsxs(React.Fragment, { children: [_jsx("div", { className: "pr-1 text-right text-xs text-muted-foreground", children: label }), Array.from({ length: 24 }, (_, hour) => {
                                                    const count = cellCount(index, hour);
                                                    const intensity = count / heatMax;
                                                    return (_jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsx("button", { type: "button", className: "h-5 rounded-sm", style: { backgroundColor: `rgba(67, 56, 202, ${0.12 + intensity * 0.88})` }, "aria-label": `${label} ${String(hour).padStart(2, '0')}:00 · ${count}` }) }), _jsxs(TooltipContent, { children: [label, " ", String(hour).padStart(2, '0'), ":00 \u00B7 ", count] })] }, `${label}-${hour}`));
                                                })] }, label)))] }) }), _jsxs("div", { className: "flex items-center gap-2 text-xs text-muted-foreground", children: [_jsx("span", { children: t('marketing_automation.sto.legendLow', 'Fewer engagements') }), _jsx("span", { className: "h-3 w-16 rounded-sm", style: { background: 'linear-gradient(90deg, rgba(67,56,202,0.12), rgba(67,56,202,1))' } }), _jsx("span", { children: t('marketing_automation.sto.legendHigh', 'More engagements') })] })] })) : null] }) }) }));
}
