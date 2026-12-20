'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Input } from "@open-mercato/ui/primitives/input";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
export default function SlaPage() {
    const t = useT();
    const runMutation = useMarketingMutation('sla');
    const [tab, setTab] = React.useState('sla');
    const [period, setPeriod] = React.useState('1h');
    const [channel, setChannel] = React.useState('all');
    const [data, setData] = React.useState(null);
    const [benchmark, setBenchmark] = React.useState(null);
    const [upgrade, setUpgrade] = React.useState(null);
    const [overrideOpen, setOverrideOpen] = React.useState(false);
    const [reason, setReason] = React.useState('');
    const [rate, setRate] = React.useState('45');
    const load = React.useCallback(() => {
        void apiCall('/api/marketing_automation/sla').then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
        void apiCall('/api/marketing_automation/sla/benchmark').then((result) => {
            if (result.ok && result.result)
                setBenchmark(result.result);
        });
        void apiCall('/api/marketing_automation/sla/upgrade').then((result) => {
            if (result.ok && result.result)
                setUpgrade(result.result);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const stateLabel = (state) => ({
        nominal: t('marketing_automation.aimd.nominal', 'Nominal'),
        throttled: t('marketing_automation.aimd.throttled', 'Auto-throttled'),
        recovering: t('marketing_automation.aimd.recovering', 'Recovering'),
    }[state] ?? t('marketing_automation.aimd.nominal', 'Nominal'));
    const columns = React.useMemo(() => [
        { id: 'channel', header: t('marketing_automation.sla.channel', 'Channel'), cell: ({ row }) => t(`marketing_automation.playbooks.channel.${row.original.channel}`, row.original.channel) },
        { id: 'state', header: t('marketing_automation.sla.state', 'AIMD state'), cell: ({ row }) => _jsx(Badge, { className: "max-w-full whitespace-normal", children: stateLabel(row.original.state) }) },
        { id: 'rate', header: t('marketing_automation.sla.rate', 'Rate vs limit'), cell: ({ row }) => _jsxs("span", { className: "tabular-nums", children: [row.original.rate, " / ", row.original.limit] }) },
        { id: 'headroom', header: t('marketing_automation.sla.headroom', 'Headroom'), cell: ({ row }) => _jsxs("span", { className: "tabular-nums", children: [row.original.headroom, "%"] }) },
    ], [t]);
    if (!data)
        return _jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx(Skeleton, { className: "h-40 w-full" })] }) });
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsxs("div", { className: "mb-4 flex flex-wrap items-start justify-between gap-2", "data-tour": "marketing-sla-header", children: [_jsxs("div", { children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.sla.title', 'Throughput and latency SLA') }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.sla.priority', 'Queue priority: transactional, then journeys, then broadcasts.') })] }), _jsx(Button, { variant: "outline", onClick: load, children: t('marketing_automation.operations.refresh', 'Refresh') })] }), data.localDegraded ? (_jsx(Alert, { className: "mb-4", children: _jsx(AlertDescription, { children: t('marketing_automation.sla.localQueue', 'The queue is running in local in-memory mode. p50/p95/p99 still work from process samples; distributed BullMQ depth needs Redis.') }) })) : null, _jsxs(Tabs, { value: tab, onValueChange: setTab, children: [_jsxs(TabsList, { children: [_jsx(TabsTrigger, { value: "sla", children: t('marketing_automation.sla.tab.sla', 'SLA and AIMD') }), _jsx(TabsTrigger, { value: "upgrade", children: t('marketing_automation.sla.tab.upgrade', 'Benchmark and upgrade') })] }), _jsxs(TabsContent, { value: "sla", children: [_jsxs("div", { className: "mb-4 flex flex-wrap gap-2", children: [_jsx(Badge, { className: "max-w-full whitespace-normal", children: stateLabel(data.regulator.state) }), _jsxs(SegmentedControl, { value: period, onValueChange: setPeriod, children: [_jsx(SegmentedControlItem, { value: "1h", children: "1h" }), _jsx(SegmentedControlItem, { value: "6h", children: "6h" }), _jsx(SegmentedControlItem, { value: "24h", children: "24h" }), _jsx(SegmentedControlItem, { value: "7d", children: "7d" })] }), _jsxs(Select, { value: channel, onValueChange: setChannel, children: [_jsx(SelectTrigger, { className: "w-48", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "all", children: t('marketing_automation.playbooks.channel.all', 'Any channel') }), _jsx(SelectItem, { value: "email", children: t('marketing_automation.playbooks.channel.email', 'Email') }), _jsx(SelectItem, { value: "whatsapp", children: t('marketing_automation.playbooks.channel.whatsapp', 'WhatsApp') })] })] })] }), _jsx("div", { className: "mb-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4", children: [
                                        [t('marketing_automation.sla.p50', 'Latency p50'), `${data.kpis.p50} ms`],
                                        [t('marketing_automation.sla.p95', 'Latency p95'), `${data.kpis.p95} ms`],
                                        [t('marketing_automation.sla.p99', 'Latency p99'), `${data.kpis.p99} ms`],
                                        [t('marketing_automation.sla.lost', 'Lost messages'), data.kpis.lostMessages],
                                    ].map(([label, value]) => (_jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: label }), _jsx("div", { className: "text-2xl font-semibold tabular-nums", children: value })] }, String(label)))) }), _jsx("div", { className: "overflow-x-auto", children: _jsx(DataTable, { columns: columns, data: data.channels.filter((row) => channel === 'all' || row.channel === channel) }) }), _jsx(Button, { className: "mt-3", variant: "outline", onClick: () => setOverrideOpen(true), children: t('marketing_automation.aimd.override', 'Emergency limit') })] }), _jsx(TabsContent, { value: "upgrade", children: !benchmark ? _jsx(EmptyState, { title: t('marketing_automation.sla.benchmarkEmpty', 'No GA benchmark has been recorded yet'), description: "node benchmarks/ga-1m/run.mjs" }) : (_jsxs("div", { className: "grid grid-cols-1 gap-4 md:grid-cols-2", children: [_jsxs("div", { className: "rounded-lg border p-4", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.sla.benchmarkTitle', 'GA benchmark 100k–1M') }), _jsxs("p", { className: "text-sm tabular-nums", children: [t('marketing_automation.sla.segment100k', 'Segment evaluation 100k'), ": ", benchmark.result.segment100kMs, " ms"] }), _jsxs("p", { className: "text-sm tabular-nums", children: [t('marketing_automation.sla.segment1m', 'Segment evaluation 1M'), ": ", benchmark.result.segment1mMs, " ms"] }), _jsxs("p", { className: "text-sm tabular-nums", children: [t('marketing_automation.sla.broadcast', 'Streaming broadcast'), ": ", benchmark.result.broadcastPerSec, " msg/s"] }), _jsxs("p", { className: "text-sm", children: [t('marketing_automation.sla.cli', 'Run on staging'), ": ", benchmark.cli] })] }), _jsxs("div", { className: "rounded-lg border p-4", children: [_jsx("div", { className: "font-medium", children: t('marketing_automation.upgrade.title', 'Upgrade checklist v0.x to v1.0.0') }), (upgrade?.items ?? []).map((item) => (_jsxs("p", { className: "text-sm", children: [_jsx("a", { className: "underline", href: item.href, children: t(`marketing_automation.upgrade.${item.id}`, item.id) }), ' · ', item.status === 'verified' ? t('marketing_automation.upgrade.verified', 'Verified') : t('marketing_automation.upgrade.action', 'Needs action')] }, item.id)))] })] })) })] }), _jsx(Dialog, { open: overrideOpen, onOpenChange: setOverrideOpen, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.aimd.overrideTitle', 'Set an emergency throughput limit') }) }), _jsx(Input, { value: rate, onChange: (event) => setRate(event.target.value) }), _jsx(Input, { value: reason, onChange: (event) => setReason(event.target.value), placeholder: t('marketing_automation.aimd.reason', 'Reason') }), _jsx(DialogFooter, { children: _jsx(Button, { onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/sla/override', {
                                        method: 'POST', headers: { 'content-type': 'application/json' },
                                        body: JSON.stringify({ channel: 'whatsapp', ratePercent: Number(rate), reason, confirm: true, expiresInMinutes: 60 }),
                                    })).then(() => { setOverrideOpen(false); load(); }), children: t('marketing_automation.aimd.confirm', 'Confirm limit') }) })] }) })] }) }));
}
