'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { RowActions } from "@open-mercato/ui/backend/RowActions";
import { Button } from "@open-mercato/ui/primitives/button";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Radio, RadioGroup } from "@open-mercato/ui/primitives/radio";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@open-mercato/ui/primitives/sheet";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { formatDateTime } from "@open-mercato/shared/lib/time";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
function platformLabel(t, platform) {
    if (platform === 'meta')
        return t('marketing_automation.v09.adSync.platform.meta', 'Meta Ads');
    if (platform === 'google')
        return t('marketing_automation.v09.adSync.platform.google', 'Google Ads');
    if (platform === 'linkedin')
        return t('marketing_automation.v09.adSync.platform.linkedin', 'LinkedIn Ads');
    if (platform === 'webhook')
        return t('marketing_automation.v09.adSync.platform.webhook', 'Signed Webhook');
    return platform;
}
function connectionStatusLabel(t, status) {
    if (status === 'connected')
        return t('marketing_automation.v09.adSync.status.connected', 'Connected');
    if (status === 'disconnected')
        return t('marketing_automation.v09.adSync.status.disconnected', 'Disconnected');
    if (status === 'expired')
        return t('marketing_automation.v09.adSync.status.expired', 'Expired');
    if (status === 'error')
        return t('marketing_automation.v09.adSync.status.error', 'Error');
    return status;
}
function ruleStatusLabel(t, status) {
    if (status === 'draft')
        return t('marketing_automation.v09.adSync.status.draft', 'Draft');
    if (status === 'active')
        return t('marketing_automation.v09.adSync.status.active', 'Active');
    if (status === 'paused')
        return t('marketing_automation.v09.adSync.status.paused', 'Paused');
    return status;
}
function modeLabel(t, mode) {
    if (mode === 'include')
        return t('marketing_automation.v09.adSync.include', 'Include');
    if (mode === 'suppress')
        return t('marketing_automation.v09.adSync.suppress', 'Suppress');
    return mode;
}
function runStatusLabel(t, status) {
    if (status === 'ok')
        return t('marketing_automation.v09.adSync.run.ok', 'Completed');
    if (status === 'error')
        return t('marketing_automation.v09.adSync.status.error', 'Error');
    if (status === 'retry')
        return t('marketing_automation.v09.adSync.run.retry', 'Retrying');
    return status;
}
export default function AdSyncPage() {
    const t = useT();
    const runMutation = useMarketingMutation('ad-sync');
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const [data, setData] = React.useState(null);
    const [open, setOpen] = React.useState(false);
    const [segmentId, setSegmentId] = React.useState('');
    const [platform, setPlatform] = React.useState('meta');
    const [mode, setMode] = React.useState('include');
    const [excludeBuyers, setExcludeBuyers] = React.useState(true);
    const [excludeHoldout, setExcludeHoldout] = React.useState(true);
    const [excludeDebtors, setExcludeDebtors] = React.useState(false);
    const [funnel, setFunnel] = React.useState(null);
    const [step, setStep] = React.useState(0);
    const [webhookOpen, setWebhookOpen] = React.useState(false);
    const [webhookUrl, setWebhookUrl] = React.useState('');
    const [webhookSecret, setWebhookSecret] = React.useState('');
    const [webhookError, setWebhookError] = React.useState(null);
    const load = React.useCallback(async () => {
        const result = await apiCall('/api/marketing_automation/ad-sync');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const activateRule = React.useCallback(async (ruleId) => {
        const ok = await confirm({
            text: t('marketing_automation.v09.adSync.activateConfirm', 'Activate this audience sync? Hashed identifiers will start flowing to the destination on the next run.'),
        });
        if (!ok)
            return;
        await runMutation(() => apiCallOrThrow(`/api/marketing_automation/ad-sync/rules/${ruleId}/activate`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({}),
        }));
        await load();
    }, [confirm, load, runMutation, t]);
    const runRule = React.useCallback(async (ruleId) => {
        await runMutation(() => apiCallOrThrow(`/api/marketing_automation/ad-sync/rules/${ruleId}/run`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({}),
        }));
        await load();
    }, [load, runMutation]);
    const ruleColumns = React.useMemo(() => [
        { accessorKey: 'segmentName', header: t('marketing_automation.v09.adSync.segment', 'Source segment') },
        { accessorKey: 'platform', header: t('marketing_automation.v09.adSync.platform', 'Destination'), cell: ({ row }) => platformLabel(t, row.original.platform) },
        { accessorKey: 'mode', header: t('marketing_automation.v09.adSync.mode', 'Mode'), cell: ({ row }) => modeLabel(t, row.original.mode) },
        { accessorKey: 'status', header: t('marketing_automation.v09.adSync.status', 'Status'), cell: ({ row }) => ruleStatusLabel(t, row.original.status) },
        { accessorKey: 'lastRunAt', header: t('marketing_automation.v09.adSync.when', 'When'), cell: ({ row }) => row.original.lastRunAt ? (formatDateTime(row.original.lastRunAt) ?? '') : '—' },
        {
            id: 'actions',
            header: t('marketing_automation.v09.adSync.actions', 'Actions'),
            cell: ({ row }) => (_jsx(RowActions, { items: [
                    ...(row.original.status === 'draft' ? [{ id: 'activate', label: t('marketing_automation.v09.adSync.activate', 'Activate'), onSelect: () => { void activateRule(row.original.id); } }] : []),
                    ...(row.original.status === 'active' ? [{ id: 'run', label: t('marketing_automation.v09.adSync.runNow', 'Run now'), onSelect: () => { void runRule(row.original.id); } }] : []),
                ] })),
        },
    ], [activateRule, runRule, t]);
    const runColumns = React.useMemo(() => [
        { accessorKey: 'createdAt', header: t('marketing_automation.v09.adSync.when', 'When'), cell: ({ row }) => formatDateTime(row.original.createdAt) ?? '' },
        { accessorKey: 'addedCount', header: t('marketing_automation.v09.adSync.added', 'Added') },
        { accessorKey: 'removedCount', header: t('marketing_automation.v09.adSync.removed', 'Removed') },
        { accessorKey: 'filteredCount', header: t('marketing_automation.v09.adSync.filtered', 'Filtered') },
        { accessorKey: 'status', header: t('marketing_automation.v09.adSync.status', 'Status'), cell: ({ row }) => runStatusLabel(t, row.original.status) },
    ], [t]);
    if (!data)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(Spinner, {}) }) });
    const connectPlatform = (connection) => {
        if (connection.platform === 'webhook') {
            setWebhookUrl('');
            setWebhookSecret('');
            setWebhookError(null);
            setWebhookOpen(true);
            return;
        }
        void runMutation(() => apiCallOrThrow('/api/marketing_automation/ad-sync/connections', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ platform: connection.platform, action: 'connect' }),
        })).then(() => load());
    };
    const submitWebhook = () => {
        if (!webhookUrl.startsWith('https://')) {
            setWebhookError(t('marketing_automation.v09.adSync.httpsRequired', 'The webhook URL must start with https://'));
            return;
        }
        if (!webhookSecret.trim()) {
            setWebhookError(t('marketing_automation.v09.adSync.secretRequired', 'Enter a webhook secret'));
            return;
        }
        void runMutation(() => apiCallOrThrow('/api/marketing_automation/ad-sync/connections', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ platform: 'webhook', action: 'connect', webhookUrl, webhookSecret }),
        })).then(() => {
            setWebhookOpen(false);
            return load();
        });
    };
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: AUDIENCE_TABS }), _jsxs("div", { className: "mb-3 flex items-center justify-between gap-2", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.v09.adSync.title', 'Paid ad audiences') }), _jsx(Button, { type: "button", onClick: () => { setOpen(true); setStep(0); }, children: t('marketing_automation.v09.adSync.newRule', 'New sync rule') })] }), _jsx("div", { className: "mb-4 grid gap-3 md:grid-cols-4", children: data.connections.map((connection) => (_jsxs("div", { className: "rounded-md border border-border p-3", children: [_jsx("div", { className: "font-medium", children: platformLabel(t, connection.platform) }), _jsx(StatusBadge, { variant: connection.status === 'connected' ? 'success' : connection.status === 'error' || connection.status === 'expired' ? 'error' : 'neutral', children: connectionStatusLabel(t, connection.status) }), _jsx("div", { className: "mt-2 flex gap-2", children: connection.status === 'connected' ? (_jsx(Button, { size: "sm", variant: "outline", onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/ad-sync/connections', {
                                        method: 'POST', headers: { 'content-type': 'application/json' },
                                        body: JSON.stringify({ platform: connection.platform, action: 'disconnect' }),
                                    })).then(() => load()), children: t('marketing_automation.v09.adSync.disconnect', 'Disconnect') })) : (_jsx(Button, { size: "sm", variant: "outline", onClick: () => connectPlatform(connection), children: t('marketing_automation.v09.adSync.connect', 'Connect') })) }), connection.lastError ? _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: connection.lastError }) }) : null] }, connection.platform))) }), _jsx(DataTable, { title: t('marketing_automation.v09.adSync.rules', 'Active sync rules'), columns: ruleColumns, data: data.rules }), _jsx(DataTable, { title: t('marketing_automation.v09.adSync.history', 'Delta sync history'), columns: runColumns, data: data.runs }), _jsx(Sheet, { open: open, onOpenChange: setOpen, children: _jsxs(SheetContent, { children: [_jsx(SheetHeader, { children: _jsx(SheetTitle, { children: t('marketing_automation.v09.adSync.newRule', 'New sync rule') }) }), _jsxs("div", { className: "mt-4 space-y-3", children: [_jsx("div", { className: "flex gap-2", children: [0, 1, 2].map((index) => (_jsx(Button, { size: "sm", variant: step === index ? 'default' : 'outline', onClick: () => setStep(index), children: index + 1 }, index))) }), step === 0 ? (_jsxs(Select, { value: segmentId, onValueChange: setSegmentId, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, { placeholder: t('marketing_automation.v09.adSync.pickSegment', 'Choose a segment') }) }), _jsx(SelectContent, { children: data.segments.map((segment) => _jsx(SelectItem, { value: segment.id, children: segment.name }, segment.id)) })] })) : null, step === 1 ? (_jsxs(_Fragment, { children: [_jsxs(Select, { value: platform, onValueChange: setPlatform, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "meta", children: platformLabel(t, 'meta') }), _jsx(SelectItem, { value: "google", children: platformLabel(t, 'google') }), _jsx(SelectItem, { value: "linkedin", children: platformLabel(t, 'linkedin') }), _jsx(SelectItem, { value: "webhook", children: platformLabel(t, 'webhook') })] })] }), _jsxs(RadioGroup, { value: mode, onValueChange: (value) => setMode(value), children: [_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "include" }), t('marketing_automation.v09.adSync.include', 'Include')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "suppress" }), t('marketing_automation.v09.adSync.suppress', 'Suppress')] })] })] })) : null, step === 2 ? (_jsxs(_Fragment, { children: [_jsxs("label", { className: "flex items-center justify-between gap-2 text-sm", children: [t('marketing_automation.v09.adSync.excludeBuyers', 'Exclude recent buyers'), _jsx(Switch, { checked: excludeBuyers, onCheckedChange: setExcludeBuyers })] }), _jsxs("label", { className: "flex items-center justify-between gap-2 text-sm", children: [t('marketing_automation.v09.adSync.excludeHoldout', 'Exclude holdout members'), _jsx(Switch, { checked: excludeHoldout, onCheckedChange: setExcludeHoldout })] }), _jsxs("label", { className: "flex items-center justify-between gap-2 text-sm", children: [t('marketing_automation.v09.adSync.excludeDebtors', 'Exclude overdue invoices'), _jsx(Switch, { checked: excludeDebtors, onCheckedChange: setExcludeDebtors })] }), _jsxs("label", { className: "flex items-center justify-between gap-2 text-sm", children: [t('marketing_automation.v09.adSync.consentLock', 'Require ads consent and hash with SHA-256'), _jsx(Switch, { checked: true, disabled: true })] }), funnel ? (_jsxs("div", { className: "space-y-1 text-sm", children: [_jsxs("div", { children: [funnel.inSegment, " \u2192 ", funnel.withAdsConsent, " \u2192 ", funnel.afterExclusions, " \u2192 ", funnel.toSend] }), _jsx(Progress, { value: funnel.inSegment ? (funnel.toSend / funnel.inSegment) * 100 : 0 })] })) : null] })) : null, _jsxs("div", { className: "flex gap-2", children: [_jsx(Button, { type: "button", variant: "outline", disabled: step === 0, onClick: () => setStep(step - 1), children: t('marketing_automation.action.back', 'Back') }), step < 2 ? _jsx(Button, { type: "button", onClick: () => setStep(step + 1), children: t('marketing_automation.action.next', 'Next') }) : (_jsx(Button, { type: "button", onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/ad-sync/rules', {
                                                    method: 'POST',
                                                    headers: { 'content-type': 'application/json' },
                                                    body: JSON.stringify({ segmentId, platform, mode, excludeRecentBuyers: excludeBuyers, excludeHoldout, excludeDebtors }),
                                                })).then(async (result) => {
                                                    setFunnel(result.result?.funnel ?? null);
                                                    await load();
                                                }), children: t('marketing_automation.v09.adSync.saveDraft', 'Save draft rule') }))] })] })] }) }), _jsx(Dialog, { open: webhookOpen, onOpenChange: setWebhookOpen, children: _jsxs(DialogContent, { children: [_jsxs(DialogHeader, { children: [_jsx(DialogTitle, { children: t('marketing_automation.v09.adSync.webhookConnect', 'Connect signed webhook') }), _jsx(DialogDescription, { children: t('marketing_automation.v09.adSync.webhookHelp', 'Audience deltas are posted to this HTTPS endpoint and signed with the secret.') })] }), _jsxs("div", { className: "space-y-3", children: [_jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v09.adSync.webhookUrl', 'Webhook URL') }), _jsx(Input, { value: webhookUrl, onChange: (event) => setWebhookUrl(event.target.value), placeholder: "https://" })] }), _jsxs("div", { children: [_jsx(Label, { children: t('marketing_automation.v09.adSync.webhookSecret', 'Webhook secret') }), _jsx(Input, { type: "password", value: webhookSecret, onChange: (event) => setWebhookSecret(event.target.value) })] }), webhookError ? _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: webhookError }) }) : null] }), _jsxs(DialogFooter, { children: [_jsx(Button, { type: "button", variant: "outline", onClick: () => setWebhookOpen(false), children: t('marketing_automation.action.cancel', 'Cancel') }), _jsx(Button, { type: "button", onClick: submitWebhook, children: t('marketing_automation.v09.adSync.connect', 'Connect') })] })] }) }), ConfirmDialogElement] }) }));
}
