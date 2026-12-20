'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import Link from "next/link";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Radio, RadioGroup } from "@open-mercato/ui/primitives/radio";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@open-mercato/ui/primitives/sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Checkbox } from "@open-mercato/ui/primitives/checkbox";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "./useMarketingMutation.js";
export function SenderPoolsPanel() {
    const t = useT();
    const runMutation = useMarketingMutation('sender-pools');
    const [pools, setPools] = React.useState([]);
    const [open, setOpen] = React.useState(false);
    const [resume, setResume] = React.useState(null);
    const [name, setName] = React.useState('');
    const [poolType, setPoolType] = React.useState('marketing');
    const [domain, setDomain] = React.useState('');
    const [note, setNote] = React.useState('');
    const [smtpOk, setSmtpOk] = React.useState(false);
    const [campaignOk, setCampaignOk] = React.useState(false);
    const [soft, setSoft] = React.useState(true);
    const load = React.useCallback(() => {
        void apiCall('/api/marketing_automation/deliverability/sender-pools').then((result) => {
            if (result.ok && result.result?.items)
                setPools(result.result.items);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const typeLabel = (value) => value === 'transactional'
        ? t('marketing_automation.deliverability.pools.transactional', 'Transactional (isolated)')
        : t('marketing_automation.deliverability.pools.marketing', 'Marketing / bulk');
    const bimiLabel = (value) => {
        const key = (value ?? 'missing').toLowerCase();
        const labels = {
            missing: t('marketing_automation.deliverability.bimi.status.missing', 'Missing'),
            svg_error: t('marketing_automation.deliverability.bimi.status.svgError', 'SVG error'),
            active_vmc: t('marketing_automation.deliverability.bimi.status.activeVmc', 'Active with VMC'),
            missing_vmc: t('marketing_automation.deliverability.bimi.status.missingVmc', 'BIMI ready, VMC missing'),
            verified: t('marketing_automation.deliverability.bimi.status.verified', 'Verified'),
            valid: t('marketing_automation.deliverability.bimi.status.valid', 'Valid'),
            unchecked: t('marketing_automation.deliverability.bimi.status.unchecked', 'Not checked yet'),
            pending: t('marketing_automation.deliverability.bimi.status.pending', 'Check pending'),
            invalid: t('marketing_automation.deliverability.bimi.status.invalid', 'Invalid'),
            error: t('marketing_automation.deliverability.bimi.status.error', 'Check failed'),
            ok: t('marketing_automation.deliverability.bimi.status.ok', 'Record found'),
        };
        return labels[key] ?? t('marketing_automation.deliverability.bimi.status.unknown', 'Unknown BIMI status');
    };
    const vmcLabel = (value) => {
        const key = (value ?? 'missing').toLowerCase();
        const labels = {
            ok: t('marketing_automation.deliverability.bimi.vmc.ok', 'VMC valid'),
            missing: t('marketing_automation.deliverability.bimi.vmc.missing', 'VMC missing'),
            expired: t('marketing_automation.deliverability.bimi.vmc.expired', 'VMC expired'),
            verified: t('marketing_automation.deliverability.bimi.vmc.verified', 'VMC verified'),
            valid: t('marketing_automation.deliverability.bimi.vmc.valid', 'VMC valid'),
            unchecked: t('marketing_automation.deliverability.bimi.vmc.unchecked', 'VMC not checked'),
            pending: t('marketing_automation.deliverability.bimi.vmc.pending', 'VMC check pending'),
            invalid: t('marketing_automation.deliverability.bimi.vmc.invalid', 'VMC invalid'),
            error: t('marketing_automation.deliverability.bimi.vmc.error', 'VMC check failed'),
        };
        return labels[key] ?? t('marketing_automation.deliverability.bimi.vmc.unknown', 'Unknown VMC status');
    };
    const circuitLabel = (pool) => {
        if (pool.circuitStatus === 'tripped')
            return t('marketing_automation.deliverability.circuitBreaker.tripped', 'Paused (bounce spike)');
        if (pool.poolType === 'transactional')
            return t('marketing_automation.deliverability.circuitBreaker.alertOnly', 'Alert only (transactional)');
        return t('marketing_automation.deliverability.circuitBreaker.ok', 'Active (OK)');
    };
    const columns = React.useMemo(() => [
        { id: 'name', header: t('marketing_automation.deliverability.pools.name', 'Pool and type'), cell: ({ row }) => _jsxs("div", { children: [_jsx("div", { className: "font-medium", children: row.original.name }), _jsx(Badge, { children: typeLabel(row.original.poolType) })] }) },
        { accessorKey: 'sendingDomain', header: t('marketing_automation.deliverability.pools.domain', 'Sending domain') },
        { id: 'bimi', header: t('marketing_automation.deliverability.bimi.col', 'BIMI / VMC'), cell: ({ row }) => `${bimiLabel(row.original.bimiStatus)} · ${vmcLabel(row.original.vmcStatus)}` },
        { id: 'rep', header: t('marketing_automation.deliverability.pools.reputation', 'Postmaster / SNDS'), cell: ({ row }) => `${row.original.postmasterReputation ?? '—'} · ${row.original.sndsStatus ?? '—'}` },
        { id: 'circuit', header: t('marketing_automation.deliverability.circuitBreaker.col', 'Circuit breaker'), cell: ({ row }) => circuitLabel(row.original) },
        { id: 'actions', header: t('marketing_automation.deliverability.pools.actions', 'Actions'), cell: ({ row }) => (_jsxs("div", { className: "flex gap-2", children: [_jsx(Button, { size: "sm", variant: "outline", onClick: () => void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability/sender-pools/${row.original.id}/check-bimi`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dnsTxt: 'v=BIMI1', svg: '<svg baseProfile="tiny-ps"></svg>' }) })).then(() => load()), children: t('marketing_automation.deliverability.bimi.check', 'Check BIMI') }), row.original.circuitStatus === 'tripped' ? _jsx(Button, { size: "sm", variant: "destructive", onClick: () => setResume(row.original), children: t('marketing_automation.deliverability.circuitBreaker.resume', 'Resume pool') }) : null] })) },
    ], [t]);
    return (_jsxs("div", { className: "space-y-4", children: [_jsx(Alert, { children: _jsxs(AlertDescription, { className: "flex flex-wrap items-center justify-between gap-2", children: [_jsx("span", { children: t('marketing_automation.deliverability.pools.dnsHint', 'Check SPF, DKIM and DMARC in the channel wizard.') }), _jsx(Button, { size: "sm", variant: "outline", asChild: true, children: _jsx(Link, { href: "/backend/marketing/channels", children: t('marketing_automation.deliverability.pools.openDns', 'Open DNS tester') }) })] }) }), _jsx("div", { className: "flex justify-end", children: _jsx(Button, { onClick: () => setOpen(true), "data-tour": "marketing_automation.deliverability.pools", children: t('marketing_automation.deliverability.pools.add', 'Add sender pool') }) }), _jsx("div", { className: "overflow-x-auto", children: _jsx(DataTable, { columns: columns, data: pools }) }), _jsx(Sheet, { open: open, onOpenChange: setOpen, children: _jsxs(SheetContent, { children: [_jsx(SheetHeader, { children: _jsx(SheetTitle, { children: t('marketing_automation.deliverability.pools.add', 'Add sender pool') }) }), _jsxs("div", { className: "space-y-3 p-4", children: [_jsx(Label, { htmlFor: "pool-name", children: t('marketing_automation.deliverability.pools.name', 'Pool and type') }), _jsx(Input, { id: "pool-name", value: name, onChange: (event) => setName(event.target.value) }), _jsxs(RadioGroup, { value: poolType, onValueChange: (value) => setPoolType(value), children: [_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "transactional" }), t('marketing_automation.deliverability.pools.transactional', 'Transactional (isolated)')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "marketing" }), t('marketing_automation.deliverability.pools.marketing', 'Marketing / bulk')] })] }), poolType === 'transactional' ? _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.deliverability.pools.txLock', 'Transactional pools are never auto-paused, so invoices and password resets keep flowing.') }) }) : null, _jsx(Label, { htmlFor: "pool-domain", children: t('marketing_automation.deliverability.pools.domain', 'Sending domain') }), _jsx(Input, { id: "pool-domain", value: domain, onChange: (event) => setDomain(event.target.value) }), _jsxs(Select, { defaultValue: "alert_only", children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "alert_only", children: t('marketing_automation.deliverability.circuitBreaker.alertOnly', 'Alert only (transactional)') }), _jsx(SelectItem, { value: "fallback", children: t('marketing_automation.deliverability.pools.fallback', 'Automatic fallback channel') })] })] }), _jsx(Button, { onClick: () => {
                                        void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sender-pools', {
                                            method: 'POST', headers: { 'content-type': 'application/json' },
                                            body: JSON.stringify({ name, poolType, sendingDomain: domain, circuitMode: poolType === 'transactional' ? 'alert_only' : 'auto_pause' }),
                                        })).then(() => { setOpen(false); load(); });
                                    }, children: t('marketing_automation.deliverability.pools.save', 'Save pool') })] })] }) }), _jsx(Dialog, { open: Boolean(resume), onOpenChange: (value) => {
                    if (!value)
                        setResume(null);
                }, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.deliverability.circuitBreaker.resume', 'Resume pool') }) }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Checkbox, { checked: smtpOk, onCheckedChange: (value) => setSmtpOk(value === true) }), t('marketing_automation.deliverability.circuitBreaker.checkSmtp', 'I reviewed the SMTP codes and the bounce or complaint cause.')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Checkbox, { checked: campaignOk, onCheckedChange: (value) => setCampaignOk(value === true) }), t('marketing_automation.deliverability.circuitBreaker.checkCampaign', 'I checked or paused the suspicious campaign or segment.')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Switch, { checked: soft, onCheckedChange: setSoft }), t('marketing_automation.deliverability.circuitBreaker.soft', 'Resume at 25% throughput for 60 minutes')] }), _jsx(Textarea, { value: note, onChange: (event) => setNote(event.target.value) }), _jsx(DialogFooter, { children: _jsx(Button, { disabled: !smtpOk || !campaignOk || note.trim().length < 10, onClick: () => {
                                    if (!resume)
                                        return;
                                    void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability/sender-pools/${resume.id}/circuit-breaker/resume`, {
                                        method: 'POST', headers: { 'content-type': 'application/json' },
                                        body: JSON.stringify({ note, smtpReviewed: true, campaignReviewed: true, softResume: soft }),
                                    })).then(() => { setResume(null); load(); });
                                }, children: t('marketing_automation.deliverability.circuitBreaker.confirmResume', 'Confirm and resume pool') }) })] }) })] }));
}
