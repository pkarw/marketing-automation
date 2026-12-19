'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { Button } from "@open-mercato/ui/primitives/button";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Radio, RadioGroup } from "@open-mercato/ui/primitives/radio";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@open-mercato/ui/primitives/sheet";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { AUDIENCE_TABS, MarketingSubNav } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
export default function AdSyncPage() {
    const t = useT();
    const runMutation = useMarketingMutation('ad-sync');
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
    const load = React.useCallback(async () => {
        const result = await apiCall('/api/marketing_automation/ad-sync');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const ruleColumns = React.useMemo(() => [
        { accessorKey: 'segmentName', header: t('marketing_automation.v09.adSync.segment', 'Source segment') },
        { accessorKey: 'platform', header: t('marketing_automation.v09.adSync.platform', 'Destination') },
        { accessorKey: 'mode', header: t('marketing_automation.v09.adSync.mode', 'Mode') },
        { accessorKey: 'status', header: t('marketing_automation.v09.adSync.status', 'Status') },
    ], [t]);
    const runColumns = React.useMemo(() => [
        { accessorKey: 'createdAt', header: t('marketing_automation.v09.adSync.when', 'When') },
        { accessorKey: 'addedCount', header: t('marketing_automation.v09.adSync.added', 'Added') },
        { accessorKey: 'removedCount', header: t('marketing_automation.v09.adSync.removed', 'Removed') },
        { accessorKey: 'filteredCount', header: t('marketing_automation.v09.adSync.filtered', 'Filtered') },
        { accessorKey: 'status', header: t('marketing_automation.v09.adSync.status', 'Status') },
    ], [t]);
    if (!data)
        return _jsx(Page, { children: _jsx(PageBody, { children: _jsx(Spinner, {}) }) });
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: AUDIENCE_TABS }), _jsxs("div", { className: "mb-3 flex items-center justify-between gap-2", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.v09.adSync.title', 'Paid ad audiences') }), _jsx(Button, { type: "button", onClick: () => { setOpen(true); setStep(0); }, children: t('marketing_automation.v09.adSync.newRule', 'New sync rule') })] }), _jsx("div", { className: "mb-4 grid gap-3 md:grid-cols-4", children: data.connections.map((connection) => (_jsxs("div", { className: "rounded-md border border-border p-3", children: [_jsx("div", { className: "font-medium", children: connection.platform }), _jsx(StatusBadge, { variant: connection.status === 'connected' ? 'success' : connection.status === 'error' || connection.status === 'expired' ? 'error' : 'neutral', children: connection.status }), _jsxs("div", { className: "mt-2 flex gap-2", children: [_jsx(Button, { size: "sm", variant: "outline", onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/ad-sync/connections', {
                                            method: 'POST', headers: { 'content-type': 'application/json' },
                                            body: JSON.stringify({ platform: connection.platform, action: 'connect' }),
                                        })).then(() => load()), children: t('marketing_automation.v09.adSync.connect', 'Connect') }), _jsx(Button, { size: "sm", variant: "outline", onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/ad-sync/connections', {
                                            method: 'POST', headers: { 'content-type': 'application/json' },
                                            body: JSON.stringify({ platform: connection.platform, action: 'disconnect' }),
                                        })).then(() => load()), children: t('marketing_automation.v09.adSync.disconnect', 'Disconnect') })] }), connection.lastError ? _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: connection.lastError }) }) : null] }, connection.platform))) }), _jsx(DataTable, { title: t('marketing_automation.v09.adSync.rules', 'Active sync rules'), columns: ruleColumns, data: data.rules }), _jsx("h2", { className: "mb-2 mt-4 text-sm font-medium", children: t('marketing_automation.v09.adSync.history', 'Delta sync history') }), _jsx(DataTable, { title: t('marketing_automation.v09.adSync.history', 'Delta sync history'), columns: runColumns, data: data.runs }), _jsx(Sheet, { open: open, onOpenChange: setOpen, children: _jsxs(SheetContent, { children: [_jsx(SheetHeader, { children: _jsx(SheetTitle, { children: t('marketing_automation.v09.adSync.newRule', 'New sync rule') }) }), _jsxs("div", { className: "mt-4 space-y-3", children: [_jsx("div", { className: "flex gap-2", children: [0, 1, 2].map((index) => (_jsx(Button, { size: "sm", variant: step === index ? 'default' : 'outline', onClick: () => setStep(index), children: index + 1 }, index))) }), step === 0 ? (_jsxs(Select, { value: segmentId, onValueChange: setSegmentId, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, { placeholder: t('marketing_automation.v09.adSync.pickSegment', 'Choose a segment') }) }), _jsx(SelectContent, { children: data.segments.map((segment) => _jsx(SelectItem, { value: segment.id, children: segment.name }, segment.id)) })] })) : null, step === 1 ? (_jsxs(_Fragment, { children: [_jsxs(Select, { value: platform, onValueChange: setPlatform, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "meta", children: "Meta" }), _jsx(SelectItem, { value: "google", children: "Google" }), _jsx(SelectItem, { value: "linkedin", children: "LinkedIn" }), _jsx(SelectItem, { value: "webhook", children: t('marketing_automation.v09.adSync.webhook', 'Signed webhook') })] })] }), _jsxs(RadioGroup, { value: mode, onValueChange: (value) => setMode(value), children: [_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "include" }), t('marketing_automation.v09.adSync.include', 'Include')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "suppress" }), t('marketing_automation.v09.adSync.suppress', 'Suppress')] })] })] })) : null, step === 2 ? (_jsxs(_Fragment, { children: [_jsxs("label", { className: "flex items-center justify-between gap-2 text-sm", children: [t('marketing_automation.v09.adSync.excludeBuyers', 'Exclude recent buyers'), _jsx(Switch, { checked: excludeBuyers, onCheckedChange: setExcludeBuyers })] }), _jsxs("label", { className: "flex items-center justify-between gap-2 text-sm", children: [t('marketing_automation.v09.adSync.excludeHoldout', 'Exclude holdout members'), _jsx(Switch, { checked: excludeHoldout, onCheckedChange: setExcludeHoldout })] }), _jsxs("label", { className: "flex items-center justify-between gap-2 text-sm", children: [t('marketing_automation.v09.adSync.excludeDebtors', 'Exclude overdue invoices'), _jsx(Switch, { checked: excludeDebtors, onCheckedChange: setExcludeDebtors })] }), _jsxs("label", { className: "flex items-center justify-between gap-2 text-sm", children: [t('marketing_automation.v09.adSync.consentLock', 'Require ads consent and hash with SHA-256'), _jsx(Switch, { checked: true, disabled: true })] }), funnel ? (_jsxs("div", { className: "space-y-1 text-sm", children: [_jsxs("div", { children: [funnel.inSegment, " \u2192 ", funnel.withAdsConsent, " \u2192 ", funnel.afterExclusions, " \u2192 ", funnel.toSend] }), _jsx(Progress, { value: funnel.inSegment ? (funnel.toSend / funnel.inSegment) * 100 : 0 })] })) : null] })) : null, _jsxs("div", { className: "flex gap-2", children: [_jsx(Button, { type: "button", variant: "outline", disabled: step === 0, onClick: () => setStep(step - 1), children: t('marketing_automation.action.back', 'Back') }), step < 2 ? _jsx(Button, { type: "button", onClick: () => setStep(step + 1), children: t('marketing_automation.action.next', 'Next') }) : (_jsx(Button, { type: "button", onClick: () => void runMutation(() => apiCallOrThrow('/api/marketing_automation/ad-sync/rules', {
                                                    method: 'POST',
                                                    headers: { 'content-type': 'application/json' },
                                                    body: JSON.stringify({ segmentId, platform, mode, excludeRecentBuyers: excludeBuyers, excludeHoldout, excludeDebtors }),
                                                })).then(async (result) => {
                                                    setFunnel(result.result?.funnel ?? null);
                                                    await load();
                                                }), children: t('marketing_automation.v09.adSync.saveDraft', 'Save draft rule') }))] })] })] }) })] }) }));
}
