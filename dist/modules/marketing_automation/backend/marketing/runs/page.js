'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { LoadingMessage } from "@open-mercato/ui/backend/detail/LoadingMessage";
import { ErrorMessage } from "@open-mercato/ui/backend/detail/ErrorMessage";
import { EmptyState } from "@open-mercato/ui/backend/EmptyState";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Button } from "@open-mercato/ui/primitives/button";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav } from "../../../components/MarketingNav.js";
export default function MarketingRunsPage() {
    const t = useT();
    const [runs, setRuns] = React.useState([]);
    const [deadLetters, setDeadLetters] = React.useState([]);
    const [statusFilter, setStatusFilter] = React.useState('all');
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(null);
    const load = React.useCallback(async () => {
        setLoading(true);
        setError(null);
        const res = await apiCall(`/api/marketing_automation/runs?status=${encodeURIComponent(statusFilter)}`);
        if (!res.ok || !res.result) {
            setError('Failed to load campaign runs');
            setLoading(false);
            return;
        }
        setRuns(res.result.items);
        setDeadLetters(res.result.deadLetters);
        setLoading(false);
    }, [statusFilter]);
    React.useEffect(() => {
        void load();
    }, [load]);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsxs("div", { className: "mb-4", children: [_jsx("h1", { className: "text-2xl font-semibold tracking-tight", children: t('marketing_automation.nav.runs', 'Campaign Runs') }), _jsx("p", { className: "text-sm text-muted-foreground mt-1", children: "Inspect active, waiting, completed, and dead-lettered journey runs." })] }), _jsx(MarketingSubNav, {}), _jsx("div", { className: "flex flex-wrap gap-2 mb-4", children: ['all', 'running', 'waiting', 'completed', 'dead'].map((st) => (_jsx(Button, { size: "sm", variant: statusFilter === st ? 'default' : 'outline', onClick: () => setStatusFilter(st), children: st }, st))) }), loading ? (_jsx(LoadingMessage, { label: "Loading runs..." })) : error ? (_jsx(ErrorMessage, { label: error })) : runs.length === 0 ? (_jsx(EmptyState, { title: "No campaign runs recorded yet", description: "Publish a campaign and trigger an event or run a scheduled sweep to observe journey execution here." })) : (_jsx("div", { className: "rounded-lg border border-border bg-card overflow-x-auto mb-6", children: _jsxs("table", { className: "w-full text-sm", children: [_jsx("thead", { className: "border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground", children: _jsxs("tr", { children: [_jsx("th", { className: "px-4 py-3", children: "Campaign" }), _jsx("th", { className: "px-4 py-3", children: "Trigger" }), _jsx("th", { className: "px-4 py-3", children: "Status" }), _jsx("th", { className: "px-4 py-3", children: "Step" }), _jsx("th", { className: "px-4 py-3", children: "Attempts" }), _jsx("th", { className: "px-4 py-3", children: "Started" })] }) }), _jsx("tbody", { className: "divide-y divide-border", children: runs.map((run) => (_jsxs("tr", { children: [_jsx("td", { className: "px-4 py-3 font-medium", children: run.campaignName }), _jsx("td", { className: "px-4 py-3 text-xs font-mono", children: run.triggerEventId }), _jsx("td", { className: "px-4 py-3", children: _jsx(Badge, { variant: run.status === 'dead' ? 'destructive' : run.status === 'completed' ? 'default' : 'secondary', children: run.status }) }), _jsx("td", { className: "px-4 py-3 tabular-nums", children: run.currentStepIndex }), _jsx("td", { className: "px-4 py-3 tabular-nums", children: run.attempts }), _jsx("td", { className: "px-4 py-3 text-xs text-muted-foreground", children: new Date(run.startedAt).toLocaleString() })] }, run.id))) })] }) })), deadLetters.length > 0 ? (_jsxs("div", { className: "rounded-lg border border-border bg-card p-4 space-y-2", children: [_jsx("h2", { className: "text-sm font-semibold", children: "Recent Dead Letters" }), _jsx("ul", { className: "space-y-1 text-xs", children: deadLetters.map((dl) => (_jsxs("li", { className: "rounded border border-border p-2 flex justify-between gap-2", children: [_jsxs("span", { children: [_jsx(Badge, { variant: "destructive", children: dl.source }), " ", dl.eventId ?? '—', ": ", dl.error] }), _jsx("span", { className: "text-muted-foreground", children: new Date(dl.createdAt).toLocaleString() })] }, dl.id))) })] })) : null] }) }));
}
