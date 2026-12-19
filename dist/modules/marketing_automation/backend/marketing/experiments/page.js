"use client";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { KpiCard, LineChart } from "@open-mercato/ui/backend/charts";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Slider } from "@open-mercato/ui/primitives/slider";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { DateRangePicker } from "@open-mercato/ui/primitives/date-range-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, } from "@open-mercato/ui/primitives/dialog";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher, readBrandContext } from "../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
export default function ExperimentsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('holdouts');
    const [holdouts, setHoldouts] = React.useState([]);
    const [lift, setLift] = React.useState(null);
    const [dealLift, setDealLift] = React.useState(null);
    const [stream, setStream] = React.useState('orders');
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(false);
    const [creating, setCreating] = React.useState(false);
    const [name, setName] = React.useState('');
    const [percent, setPercent] = React.useState(10);
    const [scope, setScope] = React.useState('global');
    const [campaignId, setCampaignId] = React.useState('');
    const [campaigns, setCampaigns] = React.useState([]);
    const [range, setRange] = React.useState(null);
    const load = React.useCallback(async () => {
        setLoading(true);
        setError(false);
        const list = await apiCall('/api/marketing_automation/holdouts');
        if (!list.ok) {
            setError(true);
            setLoading(false);
            return;
        }
        const rows = list.result?.holdouts ?? [];
        setHoldouts(rows);
        const campaignList = await apiCall('/api/marketing_automation/campaigns?pageSize=100');
        setCampaigns((campaignList.result?.items ?? []).map((row) => ({ id: String(row.id), name: String(row.name) })));
        const active = rows.find((row) => row.status === 'active') ?? rows[0];
        if (active) {
            const channel = readBrandContext();
            const qs = channel ? `?salesChannelId=${encodeURIComponent(channel)}` : '';
            const [orders, deals] = await Promise.all([
                apiCall(`/api/marketing_automation/holdouts/${active.id}/lift${qs}${qs ? '&' : '?'}stream=orders`),
                apiCall(`/api/marketing_automation/holdouts/${active.id}/lift${qs}${qs ? '&' : '?'}stream=deals`),
            ]);
            setLift(orders.result ?? null);
            setDealLift(deals.result ?? null);
        }
        else {
            setLift(null);
            setDealLift(null);
        }
        setLoading(false);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const create = async (activate) => {
        await runMutation(() => apiCall('/api/marketing_automation/holdouts', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                name: name || t('marketing_automation.experiments.defaultName', 'Global incremental test'),
                scope,
                holdoutPercent: percent,
                campaignId: scope === 'campaign' ? campaignId || null : null,
                startsAt: range?.start.toISOString() ?? null,
                endsAt: range?.end.toISOString() ?? null,
                activate,
            }),
        }));
        setCreating(false);
        void load();
    };
    const active = holdouts.find((row) => row.status === 'active');
    const shown = stream === 'deals' ? dealLift : lift;
    const columns = [
        { accessorKey: 'name', header: t('marketing_automation.experiments.col.name', 'Experiment') },
        { accessorKey: 'scope', header: t('marketing_automation.experiments.col.scope', 'Scope') },
        { accessorKey: 'holdoutPercent', header: t('marketing_automation.experiments.col.holdout', 'Holdout') },
        { accessorKey: 'status', header: t('marketing_automation.experiments.col.status', 'Status') },
    ];
    return (_jsx(Page, { children: _jsx(PageBody, { children: _jsxs(TooltipProvider, { children: [_jsx(BrandSwitcher, { onChange: () => { void load(); } }), _jsx(MarketingSubNav, { items: OVERVIEW_TABS }), _jsx(SectionHeader, { title: t('marketing_automation.experiments.title', 'Experiments and holdout'), action: _jsx(Button, { onClick: () => setCreating(true), children: t('marketing_automation.experiments.holdout.create', 'New holdout experiment') }) }), loading ? _jsx(Skeleton, { className: "h-40 w-full" }) : null, error ? _jsx(ErrorMessage, { label: t('marketing_automation.experiments.error', 'Could not load experiments.') }) : null, !loading && !error && holdouts.length === 0 ? (_jsx(EmptyState, { title: t('marketing_automation.experiments.empty', 'No holdout experiments yet'), description: t('marketing_automation.experiments.emptyHint', 'Measure how much net revenue marketing adds beyond organic sales.'), actions: _jsx(Button, { onClick: () => { setName(t('marketing_automation.experiments.defaultName', 'Global incremental test')); setCreating(true); }, children: t('marketing_automation.experiments.startRecommended', 'Start recommended global holdout (10% for 30 days)') }) })) : null, active ? (_jsx("div", { className: "mb-4 rounded-lg border border-border p-4", children: _jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsx("span", { className: "font-medium", children: active.name }), _jsx(StatusBadge, { variant: "success", children: t('marketing_automation.experiments.active', 'Active') }), _jsxs("span", { className: "text-sm text-muted-foreground", children: [active.holdoutPercent, "%"] })] }) })) : null, shown ? (_jsxs(_Fragment, { children: [_jsxs("div", { className: "mb-4 grid gap-3 md:grid-cols-3", children: [_jsx(KpiCard, { title: t('marketing_automation.experiments.lift.b2c', 'Net lift (B2C orders)'), value: lift?.test.liftPercent ?? 0, formatValue: (value) => `${value.toFixed(1)}%` }), _jsx(KpiCard, { title: t('marketing_automation.experiments.lift.b2b', 'Net lift (B2B deals)'), value: dealLift?.test.liftPercent ?? 0, formatValue: (value) => `${value.toFixed(1)}%` }), _jsx(KpiCard, { title: t('marketing_automation.experiments.lift.significance', 'Statistical reliability'), value: shown.test.pValue, formatValue: (value) => shown.test.significant
                                            ? t('marketing_automation.experiments.lift.significant', 'Statistically significant (95%)')
                                            : shown.collecting
                                                ? t('marketing_automation.experiments.lift.collecting', 'Collecting data')
                                                : `${t('marketing_automation.experiments.lift.none', 'No significant difference')} (p=${value.toFixed(3)})` })] }), shown.collecting ? _jsx(Progress, { value: 40 }) : null, _jsx("div", { className: "mb-3", children: _jsxs(SegmentedControl, { value: stream, onValueChange: (value) => setStream(value), children: [_jsx(SegmentedControlItem, { value: "orders", children: t('marketing_automation.experiments.stream.orders', 'B2C orders') }), _jsx(SegmentedControlItem, { value: "deals", children: t('marketing_automation.experiments.stream.deals', 'B2B won deals') })] }) }), _jsxs("p", { className: "mb-2 text-sm text-muted-foreground", children: [t('marketing_automation.experiments.axisPerThousand', 'Revenue per 1,000 contacts'), shown.currency ? ` (${shown.currency})` : ''] }), _jsx(LineChart, { data: shown.series, index: "day", categories: ['treated', 'holdout'], valueFormatter: (value) => `${value.toFixed(2)} ${shown.currency ?? ''}`.trim(), categoryLabels: {
                                    treated: t('marketing_automation.experiments.treated', 'Treated'),
                                    holdout: t('marketing_automation.experiments.holdout', 'Holdout'),
                                } }), _jsx(Alert, { className: "mt-4", children: _jsxs(AlertDescription, { children: [t('marketing_automation.experiments.unassigned_bucket.title', 'Default / Unassigned'), ': ', t('marketing_automation.experiments.guestShare', 'Guest checkout orders excluded from lift'), ": ", shown.unassigned.guestOrders, ' · ', t('marketing_automation.experiments.channelShare', 'Orders without a sales channel'), ": ", shown.unassigned.unassignedChannelOrders] }) })] })) : null, holdouts.length > 0 ? _jsx(DataTable, { columns: columns, data: holdouts }) : null, _jsx(Dialog, { open: creating, onOpenChange: setCreating, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.experiments.holdout.create', 'New holdout experiment') }) }), _jsxs("div", { className: "space-y-3", children: [_jsx(Label, { htmlFor: "holdout-name", children: t('marketing_automation.experiments.holdout.name', 'Experiment name') }), _jsx(Input, { id: "holdout-name", value: name, onChange: (event) => setName(event.target.value) }), _jsxs(SegmentedControl, { value: scope, onValueChange: (value) => setScope(value), children: [_jsx(SegmentedControlItem, { value: "global", children: t('marketing_automation.experiments.scope.global', 'Global') }), _jsx(SegmentedControlItem, { value: "campaign", children: t('marketing_automation.experiments.scope.campaign', 'Campaign') })] }), scope === 'campaign' ? (_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.experiments.campaignPicker', 'Campaign') }), _jsxs(Select, { value: campaignId, onValueChange: setCampaignId, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, { placeholder: t('marketing_automation.experiments.campaignPicker', 'Campaign') }) }), _jsx(SelectContent, { children: campaigns.map((campaign) => _jsx(SelectItem, { value: campaign.id, children: campaign.name }, campaign.id)) })] })] })) : null, _jsx(Label, { children: t('marketing_automation.experiments.holdout.percent', 'Control group size') }), _jsx(Slider, { min: 5, max: 20, step: 1, value: [percent], onValueChange: (value) => setPercent(value[0] ?? 10) }), _jsx("div", { className: "flex gap-2", children: [5, 10, 15, 20].map((preset) => (_jsxs(Button, { size: "sm", variant: percent === preset ? 'default' : 'outline', onClick: () => setPercent(preset), children: [preset, "%"] }, preset))) }), _jsx(DateRangePicker, { value: range, onChange: (next) => setRange(next) }), _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.experiments.transactional_never_held_out', 'Transactional, DOI, order confirmation and service messages are never held out.') }) }), _jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.experiments.deterministic', 'Assignment stays fixed for the life of the test.') }) }), _jsx(TooltipContent, { children: t('marketing_automation.experiments.deterministic', 'Assignment stays fixed for the life of the test.') })] })] }), _jsxs(DialogFooter, { children: [_jsx(Button, { variant: "outline", onClick: () => setCreating(false), children: t('marketing_automation.common.cancel', 'Cancel') }), _jsx(Button, { onClick: () => { void create(true); }, children: t('marketing_automation.experiments.activate', 'Activate') })] })] }) })] }) }) }));
}
