'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Drawer, DrawerBody, DrawerContent, DrawerHeader, DrawerTitle } from "@open-mercato/ui/primitives/drawer";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@open-mercato/ui/primitives/accordion";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
export default function OperationsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('operations');
    const [tab, setTab] = React.useState('dlq');
    const [dlq, setDlq] = React.useState(null);
    const [idem, setIdem] = React.useState(null);
    const [hooks, setHooks] = React.useState(null);
    const [errorCode, setErrorCode] = React.useState('all');
    const [selected, setSelected] = React.useState([]);
    const [replayOpen, setReplayOpen] = React.useState(false);
    const [rate, setRate] = React.useState('20');
    const [explain, setExplain] = React.useState(null);
    const [hookDetail, setHookDetail] = React.useState(null);
    const load = React.useCallback(() => {
        void apiCall('/api/marketing_automation/operations/dlq').then((result) => {
            if (result.ok && result.result)
                setDlq(result.result);
        });
        void apiCall('/api/marketing_automation/operations/idempotency').then((result) => {
            if (result.ok && result.result)
                setIdem(result.result);
        });
        void apiCall('/api/marketing_automation/operations/webhooks').then((result) => {
            if (result.ok && result.result)
                setHooks(result.result);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const items = (dlq?.items ?? []).filter((item) => errorCode === 'all' || item.errorCodeNormalized === errorCode);
    const columns = React.useMemo(() => [
        { id: 'job', header: t('marketing_automation.operations.dlq.job', 'Job'), cell: ({ row }) => `${row.original.jobType ?? 'send'} · ${row.original.provider ?? '—'}` },
        { id: 'error', header: t('marketing_automation.operations.dlq.error', 'Error'), cell: ({ row }) => _jsx(Badge, { children: row.original.errorCodeNormalized ?? 'unknown' }) },
        { accessorKey: 'attempts', header: t('marketing_automation.operations.dlq.attempts', 'Attempts') },
        {
            id: 'envelope',
            header: t('marketing_automation.operations.dlq.envelope', 'Replay envelope'),
            cell: ({ row }) => (_jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsx(Badge, { children: row.original.envelopeStatus }) }), _jsx(TooltipContent, { children: row.original.envelopeStatus === 'expired' || row.original.envelopeStatus === 'erased'
                            ? t('marketing_automation.operations.dlq.envelopeExpired', 'The encrypted replay envelope expired after 14 days.')
                            : t('marketing_automation.operations.dlq.envelopeActive', 'Encrypted envelope is available for replay.') })] })),
        },
        {
            id: 'replay',
            header: t('marketing_automation.operations.dlq.actions', 'Actions'),
            cell: ({ row }) => (_jsx(Button, { size: "sm", disabled: row.original.envelopeStatus === 'expired' || row.original.envelopeStatus === 'erased', onClick: () => { setSelected([row.original.id]); setReplayOpen(true); }, children: t('marketing_automation.operations.dlq.replay', 'Replay') })),
        },
    ], [t]);
    if (!dlq)
        return _jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsx(Skeleton, { className: "h-40 w-full" })] }) });
    return (_jsx(Page, { children: _jsx(PageBody, { children: _jsxs(TooltipProvider, { children: [_jsx(MarketingSubNav, { items: SETTINGS_TABS }), _jsxs("div", { className: "mb-4 flex items-center justify-between gap-2", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.operations.title', 'Operations and reliability') }), _jsx(Button, { variant: "outline", onClick: load, children: t('marketing_automation.operations.refresh', 'Refresh') })] }), dlq.queueMode === 'local' ? (_jsx(Alert, { className: "mb-4", children: _jsx(AlertDescription, { children: t('marketing_automation.operations.localQueue', 'The queue is running in local in-process mode. Broker introspection is unavailable, but DLQ rows and replay still work.') }) })) : null, _jsxs(Tabs, { value: tab, onValueChange: setTab, children: [_jsxs(TabsList, { children: [_jsx(TabsTrigger, { value: "dlq", children: t('marketing_automation.operations.tab.dlq', 'DLQ and replay') }), _jsx(TabsTrigger, { value: "idempotency", children: t('marketing_automation.operations.tab.idempotency', 'Idempotency') }), _jsx(TabsTrigger, { value: "webhooks", children: t('marketing_automation.operations.tab.webhooks', 'ESP webhooks') }), _jsx(TabsTrigger, { value: "sla", children: t('marketing_automation.sla.tab.sla', 'SLA and AIMD') })] }), _jsxs(TabsContent, { value: "dlq", className: "space-y-3", children: [_jsxs("div", { className: "grid gap-3 md:grid-cols-4", children: [_jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.operations.dlq.pending', 'Pending DLQ') }), _jsx("div", { className: "text-2xl font-semibold", children: dlq.kpis.pending })] }), _jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.operations.dlq.errors24h', 'Send errors 24h') }), _jsx("div", { className: "text-2xl font-semibold", children: dlq.kpis.errors24h })] }), _jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.operations.dlq.replayable', 'Ready to replay') }), _jsx("div", { className: "text-2xl font-semibold", children: dlq.kpis.replayable })] }), _jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.operations.dlq.expired', 'Expired envelopes') }), _jsx("div", { className: "text-2xl font-semibold", children: dlq.kpis.expiredEnvelopes })] })] }), _jsxs(Select, { value: errorCode, onValueChange: setErrorCode, children: [_jsx(SelectTrigger, { className: "w-56", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "all", children: t('marketing_automation.operations.dlq.allCodes', 'All error codes') }), _jsx(SelectItem, { value: "429", children: "429" }), _jsx(SelectItem, { value: "401", children: "401" }), _jsx(SelectItem, { value: "503", children: "503" }), _jsx(SelectItem, { value: "422", children: "422" })] })] }), items.length === 0 ? _jsx(EmptyState, { title: t('marketing_automation.operations.dlq.empty', 'No failed jobs — every queue is clean.') }) : _jsx(DataTable, { columns: columns, data: items })] }), _jsxs(TabsContent, { value: "idempotency", className: "space-y-3", children: [_jsxs("div", { className: "grid gap-3 md:grid-cols-3", children: [_jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs", children: t('marketing_automation.operations.idempotency.blocked24h', 'Blocked duplicates 24h') }), _jsx("div", { className: "text-2xl font-semibold", children: idem?.stats.blocked24h ?? 0 })] }), _jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs", children: t('marketing_automation.operations.idempotency.blocked7d', 'Blocked duplicates 7d') }), _jsx("div", { className: "text-2xl font-semibold", children: idem?.stats.blocked7d ?? 0 })] }), _jsxs("div", { className: "rounded-lg border p-3", children: [_jsx("div", { className: "text-xs", children: t('marketing_automation.operations.idempotency.retained', 'Retained keys') }), _jsx("div", { className: "text-2xl font-semibold", children: idem?.stats.retained ?? 0 })] })] }), (idem?.items ?? []).map((item) => (_jsxs("div", { className: "flex items-center justify-between rounded-md border p-3 text-sm", children: [_jsxs("span", { children: [item.lastBlockReason ?? 'duplicate', " \u00B7 ", item.blockedCount] }), _jsx(Button, { size: "sm", variant: "outline", onClick: () => setExplain(item), children: t('marketing_automation.operations.idempotency.explain', 'Explain') })] }, item.id)))] }), _jsx(TabsContent, { value: "webhooks", children: (hooks?.items ?? []).length === 0 ? _jsx(EmptyState, { title: t('marketing_automation.operations.webhooks.empty', 'No ESP webhooks recorded yet.') }) : (_jsx("div", { className: "space-y-2", children: (hooks?.items ?? []).map((item) => (_jsxs("button", { type: "button", className: "flex w-full items-center justify-between rounded-md border p-3 text-left text-sm", onClick: () => setHookDetail(item), children: [_jsxs("span", { children: [item.provider, " \u00B7 ", item.eventType ?? '—'] }), _jsx(Badge, { children: item.hmacStatus })] }, item.id))) })) }), _jsxs(TabsContent, { value: "sla", children: [_jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.sla.operationsHint', 'Open the SLA console for p50/p95/p99, queue depth and AIMD auto-backpressure.') }) }), _jsx(Button, { className: "mt-3", asChild: true, children: _jsx("a", { href: "/backend/marketing/sla", children: t('marketing_automation.sla.nav', 'SLA console') }) })] })] }), _jsx(Dialog, { open: replayOpen, onOpenChange: setReplayOpen, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.operations.dlq.replayTitle', 'Replay selected jobs') }) }), _jsx("p", { className: "text-sm", children: t('marketing_automation.operations.dlq.replayHelp', 'Each job receives a replay key tied to the original step. Recipients who already received the message are skipped.') }), _jsxs(Select, { value: rate, onValueChange: setRate, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "5", children: t('marketing_automation.operations.dlq.rateCareful', 'Careful after 429 (5/s)') }), _jsx(SelectItem, { value: "20", children: t('marketing_automation.operations.dlq.rateStandard', 'Standard (20/s)') }), _jsx(SelectItem, { value: "50", children: t('marketing_automation.operations.dlq.rateMax', 'Maximum (50/s)') })] })] }), _jsxs(DialogFooter, { children: [_jsx(Button, { variant: "outline", onClick: () => setReplayOpen(false), children: t('marketing_automation.action.cancel', 'Cancel') }), _jsx(Button, { onClick: () => {
                                                void runMutation(() => apiCallOrThrow('/api/marketing_automation/operations/dlq/replay', {
                                                    method: 'POST',
                                                    headers: { 'content-type': 'application/json' },
                                                    body: JSON.stringify({ ids: selected, ratePerSecond: Number(rate) }),
                                                })).then(() => { setReplayOpen(false); load(); });
                                            }, children: t('marketing_automation.operations.dlq.replay', 'Replay') })] })] }) }), _jsx(Drawer, { open: Boolean(explain), onOpenChange: (open) => {
                            if (!open)
                                setExplain(null);
                        }, children: _jsxs(DrawerContent, { children: [_jsx(DrawerHeader, { children: _jsx(DrawerTitle, { children: t('marketing_automation.operations.idempotency.why', 'Why was this duplicate skipped?') }) }), _jsxs(DrawerBody, { children: [_jsx("p", { className: "text-sm", children: t('marketing_automation.operations.idempotency.whyBody', 'The original send or event was already claimed, so a retry was blocked to protect the recipient from a second message.') }), _jsx(Accordion, { type: "single", collapsible: true, children: _jsxs(AccordionItem, { value: "tech", children: [_jsx(AccordionTrigger, { children: t('marketing_automation.operations.idempotency.tech', 'Technical details') }), _jsx(AccordionContent, { children: explain?.key })] }) })] })] }) }), _jsx(Drawer, { open: Boolean(hookDetail), onOpenChange: (open) => {
                            if (!open)
                                setHookDetail(null);
                        }, children: _jsxs(DrawerContent, { children: [_jsx(DrawerHeader, { children: _jsx(DrawerTitle, { children: t('marketing_automation.operations.webhooks.detail', 'Webhook details') }) }), _jsxs(DrawerBody, { className: "space-y-2", children: [_jsxs("p", { children: [t('marketing_automation.operations.webhooks.hmac', 'HMAC status'), ": ", hookDetail?.hmacStatus] }), _jsxs("p", { children: [t('marketing_automation.operations.webhooks.raw', 'Raw error code'), ": ", hookDetail?.rawErrorCode ?? '—'] }), hookDetail ? (_jsx(Button, { onClick: () => {
                                                void runMutation(() => apiCallOrThrow(`/api/marketing_automation/operations/webhooks/${hookDetail.id}/reverify`, { method: 'POST' })).then(() => { setHookDetail(null); load(); });
                                            }, children: t('marketing_automation.operations.webhooks.reverify', 'Re-verify') })) : null] })] }) })] }) }) }));
}
