'use client';
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Radio, RadioGroup } from "@open-mercato/ui/primitives/radio";
import { StepIndicator } from "@open-mercato/ui/primitives/step-indicator";
import { FileUploadArea } from "@open-mercato/ui/primitives/file-upload";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, AUDIENCE_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
const PROVIDERS = ['klaviyo', 'mailchimp', 'brevo', 'hubspot'];
function formatWhen(value) {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export default function MigrationStudioPage() {
    const t = useT();
    const runMutation = useMarketingMutation('migrations');
    const [view, setView] = React.useState('new');
    const [step, setStep] = React.useState(0);
    const [provider, setProvider] = React.useState('');
    const [mode, setMode] = React.useState('api');
    const [apiKey, setApiKey] = React.useState('');
    const [files, setFiles] = React.useState([]);
    const [includeContacts, setIncludeContacts] = React.useState(true);
    const [includeLists, setIncludeLists] = React.useState(true);
    const [includeTemplates, setIncludeTemplates] = React.useState(true);
    const [conflictPolicy, setConflictPolicy] = React.useState('merge_empty');
    const [missingConsent, setMissingConsent] = React.useState('unrecorded');
    const [runId, setRunId] = React.useState(null);
    const [summary, setSummary] = React.useState(null);
    const [history, setHistory] = React.useState([]);
    const [confirmOpen, setConfirmOpen] = React.useState(false);
    const [rollbackOpen, setRollbackOpen] = React.useState(false);
    const [reason, setReason] = React.useState('');
    const [error, setError] = React.useState(null);
    const loadHistory = React.useCallback(() => {
        void apiCall('/api/marketing_automation/migrations/runs').then((result) => {
            if (result.ok && result.result?.items)
                setHistory(result.result.items);
        });
    }, []);
    React.useEffect(() => { loadHistory(); }, [loadHistory]);
    const steps = [
        t('marketing_automation.migrations.step.source', 'Source'),
        t('marketing_automation.migrations.step.scope', 'Scope and suppressions'),
        t('marketing_automation.migrations.step.dryRun', 'Dry-run and conflicts'),
        t('marketing_automation.migrations.step.import', 'Live import'),
        t('marketing_automation.migrations.step.summary', 'Summary and rollback'),
    ];
    const providerLabel = (id) => ({
        klaviyo: t('marketing_automation.migrations.provider.klaviyo', 'Klaviyo'),
        mailchimp: t('marketing_automation.migrations.provider.mailchimp', 'Mailchimp'),
        brevo: t('marketing_automation.migrations.provider.brevo', 'Brevo'),
        hubspot: t('marketing_automation.migrations.provider.hubspot', 'HubSpot'),
    }[id]);
    return (_jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: AUDIENCE_TABS }), _jsxs(TooltipProvider, { children: [_jsxs("div", { className: "mb-4 flex flex-wrap items-start justify-between gap-2", children: [_jsxs("div", { className: "min-w-0", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.migrations.title', 'Migration Studio') }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.migrations.subtitle', 'Safe migration from Klaviyo, Mailchimp, Brevo and HubSpot — always suppression-first.') })] }), _jsxs(SegmentedControl, { value: view, onValueChange: setView, "aria-label": t('marketing_automation.migrations.title', 'Migration Studio'), children: [_jsx(SegmentedControlItem, { value: "new", children: t('marketing_automation.migrations.view.new', 'New migration') }), _jsxs(SegmentedControlItem, { value: "history", children: [t('marketing_automation.migrations.view.history', 'Migration history'), " (", history.length, ")"] })] })] }), view === 'history' ? (history.length === 0 ? (_jsx(EmptyState, { title: t('marketing_automation.migrations.empty', 'No migrations yet'), actions: _jsx(Button, { onClick: () => setView('new'), children: t('marketing_automation.migrations.startFirst', 'Start the first migration') }) })) : (_jsx("div", { className: "space-y-2", children: history.map((row) => (_jsxs("div", { className: "flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm", children: [_jsxs("div", { children: [providerLabel(row.provider), " \u00B7 ", formatWhen(row.createdAt)] }), _jsx(Badge, { children: t(`marketing_automation.migrations.status.${row.status}`, row.status === 'completed' ? 'Completed' : row.status === 'dry_run' ? 'Dry-run' : 'In progress') })] }, row.id))) }))) : (_jsxs(_Fragment, { children: [_jsx("div", { className: "mb-4 overflow-x-auto", "data-tour": "marketing_automation.migrations.stepper", children: _jsx(StepIndicator, { steps: steps.map((label, index) => ({
                                            id: String(index),
                                            label,
                                            status: index < step ? 'complete' : index === step ? 'current' : 'pending',
                                        })), onStepClick: (id) => {
                                            const next = Number(id);
                                            if (next <= step)
                                                setStep(next);
                                        } }) }), error ? _jsx(Alert, { status: "error", className: "mb-3", children: _jsx(AlertDescription, { children: error }) }) : null, step === 0 ? (_jsxs("div", { className: "space-y-4", children: [_jsx("div", { className: "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4", children: PROVIDERS.map((id) => (_jsxs("button", { type: "button", onClick: () => setProvider(id), className: `rounded-lg border p-4 text-left ${provider === id ? 'border-primary' : 'border-border'}`, children: [_jsx("div", { className: "font-medium", children: providerLabel(id) }), _jsx("p", { className: "mt-1 text-xs text-muted-foreground", children: t('marketing_automation.migrations.resources', 'Suppressions · Contacts · Lists · Templates') })] }, id))) }), provider ? (_jsxs(_Fragment, { children: [_jsxs(SegmentedControl, { value: mode, onValueChange: (value) => setMode(value), "aria-label": t('marketing_automation.migrations.mode', 'Connection mode'), children: [_jsx(SegmentedControlItem, { value: "api", children: t('marketing_automation.migrations.mode.api', 'API connection') }), _jsx(SegmentedControlItem, { value: "upload", children: t('marketing_automation.migrations.mode.upload', 'Upload ZIP / CSV / JSON') })] }), mode === 'api' ? (_jsxs("div", { className: "space-y-2", children: [_jsx(Label, { htmlFor: "migration-key", children: t('marketing_automation.migrations.apiKey', 'Read-only API key') }), _jsx(Input, { id: "migration-key", type: "password", value: apiKey, onChange: (event) => setApiKey(event.target.value) }), _jsx(Button, { variant: "outline", onClick: () => {
                                                                void apiCallOrThrow('/api/marketing_automation/migrations/test-connection', {
                                                                    method: 'POST', headers: { 'content-type': 'application/json' },
                                                                    body: JSON.stringify({ provider, apiKey }),
                                                                }).then(() => setError(null)).catch(() => setError(t('marketing_automation.migrations.invalidKey', 'The API key was rejected. Check that it is a read-only key.')));
                                                            }, children: t('marketing_automation.migrations.test', 'Test connection') }), _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.migrations.vault', 'The key is encrypted in the integrations vault and is never stored in marketing tables.') }) })] })) : (_jsx(FileUploadArea, { accept: ".csv,.json,.zip,.html,text/csv,application/json", multiple: true, heading: t('marketing_automation.migrations.drop', 'Drop an export archive'), description: t('marketing_automation.migrations.dropHint', 'The raw archive is deleted after the run, within 24 hours.'), onFilesSelected: (selected) => {
                                                        void Promise.all(selected.map(async (file) => ({ name: file.name, content: await file.text() }))).then(setFiles);
                                                    } }))] })) : null] })) : null, step === 1 ? (_jsxs("div", { className: "space-y-3", children: [_jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.migrations.suppressionBanner', 'Suppression-first guarantee: unsubscribes, hard bounces and spam complaints always import as phase 1.') }) }), _jsxs("div", { className: "flex items-center justify-between rounded-md border p-3", children: [_jsx("div", { children: t('marketing_automation.migrations.phase.suppression', 'Suppressions, unsubscribes, hard bounces and spam complaints') }), _jsxs("div", { className: "flex items-center gap-2", children: [_jsx(Badge, { children: t('marketing_automation.migrations.phase.suppressionLocked', 'Always first') }), _jsx(Switch, { checked: true, disabled: true })] })] }), _jsxs("label", { className: "flex items-center justify-between rounded-md border p-3", children: [_jsx("span", { children: t('marketing_automation.migrations.phase.contacts', 'Contacts and consent history') }), _jsx(Switch, { checked: includeContacts, onCheckedChange: setIncludeContacts })] }), _jsxs("label", { className: "flex items-center justify-between rounded-md border p-3", children: [_jsx("span", { children: t('marketing_automation.migrations.phase.lists', 'Static lists and segments') }), _jsx(Switch, { checked: includeLists, onCheckedChange: setIncludeLists })] }), _jsxs("label", { className: "flex items-center justify-between rounded-md border p-3", children: [_jsx("span", { children: t('marketing_automation.migrations.phase.templates', 'Email templates with variable conversion') }), _jsx(Switch, { checked: includeTemplates, onCheckedChange: setIncludeTemplates })] })] })) : null, step === 2 ? (_jsxs("div", { className: "space-y-4", children: [_jsxs("div", { className: "grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4", children: [_jsxs("div", { className: "rounded-md border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.migrations.kpi.suppressions', 'Suppressions') }), _jsx("div", { className: "tabular-nums text-lg", children: summary?.suppressions ?? 0 })] }), _jsxs("div", { className: "rounded-md border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.migrations.kpi.contacts', 'Contacts and consents') }), _jsx("div", { className: "tabular-nums text-lg", children: summary?.contacts ?? 0 })] }), _jsxs("div", { className: "rounded-md border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.migrations.kpi.lists', 'Lists and segments') }), _jsx("div", { className: "tabular-nums text-lg", children: summary?.lists ?? 0 })] }), _jsxs("div", { className: "rounded-md border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.migrations.kpi.templates', 'Email templates') }), _jsx("div", { className: "tabular-nums text-lg", children: summary?.templates ?? 0 })] })] }), _jsxs(Tabs, { defaultValue: "conflicts", children: [_jsxs(TabsList, { children: [_jsx(TabsTrigger, { value: "conflicts", children: t('marketing_automation.migrations.tab.conflicts', 'Conflicts and consents') }), _jsx(TabsTrigger, { value: "mapping", children: t('marketing_automation.migrations.tab.mapping', 'Field mapping') }), _jsx(TabsTrigger, { value: "templates", children: t('marketing_automation.migrations.tab.templates', 'Template transpiler') })] }), _jsxs(TabsContent, { value: "conflicts", className: "space-y-3", children: [_jsxs(RadioGroup, { value: conflictPolicy, onValueChange: setConflictPolicy, children: [_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "skip" }), t('marketing_automation.migrations.conflict.skip', 'Skip existing')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "merge_empty" }), t('marketing_automation.migrations.conflict.merge', 'Merge empty fields only')] }), _jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Radio, { value: "overwrite" }), t('marketing_automation.migrations.conflict.overwrite', 'Overwrite profile data')] })] }), _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.migrations.unsubLock', 'Unsubscribed status is never overwritten with subscribed, regardless of merge strategy.') }) }), _jsxs(Select, { value: missingConsent, onValueChange: setMissingConsent, children: [_jsx(SelectTrigger, { children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "unrecorded", children: t('marketing_automation.migrations.consent.unrecorded', 'Save as no recorded decision') }), _jsx(SelectItem, { value: "doi", children: t('marketing_automation.migrations.consent.doi', 'Mark for a new double opt-in') })] })] })] }), _jsx(TabsContent, { value: "mapping", children: _jsx("p", { className: "text-sm", children: t('marketing_automation.migrations.mappingHint', 'Source fields map onto CRM first name, last name, phone and country.') }) }), _jsxs(TabsContent, { value: "templates", className: "flex flex-wrap gap-2", children: [_jsx(Badge, { children: t('marketing_automation.migrations.pill.email', 'Customer email') }), _jsx(Badge, { children: t('marketing_automation.migrations.pill.firstName', 'Customer first name') }), _jsx(Badge, { children: t('marketing_automation.migrations.pill.unsubscribe', 'Unsubscribe link') })] })] })] })) : null, step === 3 ? (_jsxs("div", { className: "space-y-3", children: [[
                                            t('marketing_automation.migrations.phase.suppression', 'Suppressions'),
                                            t('marketing_automation.migrations.phase.contacts', 'Contacts and consents'),
                                            t('marketing_automation.migrations.phase.lists', 'Lists'),
                                            t('marketing_automation.migrations.phase.templates', 'Templates'),
                                        ].map((label) => (_jsxs("div", { className: "space-y-1", children: [_jsx("div", { className: "text-sm", children: label }), _jsx(Progress, { value: summary ? 100 : 20 })] }, label))), runId ? _jsx(Button, { variant: "outline", onClick: () => void runMutation(() => apiCallOrThrow(`/api/marketing_automation/migrations/${runId}/stop`, { method: 'POST' })), children: t('marketing_automation.migrations.stop', 'Stop after the current chunk') }) : null] })) : null, step === 4 ? (_jsxs("div", { className: "space-y-3", children: [_jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.migrations.done', 'Migration finished. Suppressions stay protected during rollback.') }) }), runId ? (_jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { variant: "outline", onClick: () => void runMutation(() => apiCallOrThrow(`/api/marketing_automation/migrations/${runId}/erase-key`, { method: 'DELETE' })), children: t('marketing_automation.migrations.eraseKey', 'Delete source API key') }), _jsx(Button, { variant: "destructive", onClick: () => setRollbackOpen(true), children: t('marketing_automation.migrations.rollback', 'Roll back migration') })] })) : null] })) : null, _jsxs("div", { className: "sticky bottom-0 mt-6 flex items-center justify-between gap-2 border-t bg-background py-3", children: [step > 0 && step !== 3 ? _jsx(Button, { variant: "outline", onClick: () => setStep(step - 1), children: t('marketing_automation.migrations.back', 'Back') }) : _jsx("span", {}), step < 4 ? (_jsx(Button, { disabled: !provider, onClick: () => {
                                                if (step === 0 && mode === 'api' && provider) {
                                                    void runMutation(() => apiCallOrThrow('/api/marketing_automation/migrations/source', {
                                                        method: 'POST', headers: { 'content-type': 'application/json' },
                                                        body: JSON.stringify({ provider, apiKey }),
                                                    })).then(() => setStep(1));
                                                    return;
                                                }
                                                if (step === 1 && provider) {
                                                    void runMutation(() => apiCallOrThrow('/api/marketing_automation/migrations/dry-run', {
                                                        method: 'POST', headers: { 'content-type': 'application/json' },
                                                        body: JSON.stringify({ provider, connectionMode: mode, files, includeContacts, includeLists, includeTemplates }),
                                                    })).then((result) => { setRunId(result.result?.id ?? null); setSummary(result.result?.summary ?? null); setStep(2); });
                                                    return;
                                                }
                                                if (step === 2) {
                                                    setConfirmOpen(true);
                                                    return;
                                                }
                                                setStep(step + 1);
                                            }, children: t('marketing_automation.migrations.next', 'Next') })) : null] })] })), _jsx(Dialog, { open: confirmOpen, onOpenChange: setConfirmOpen, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.migrations.confirmTitle', 'Start migration') }) }), _jsx("p", { className: "text-sm", children: t('marketing_automation.migrations.confirmBody', 'Suppressions import first. Contacts, lists and templates follow.') }), _jsx(DialogFooter, { children: _jsx(Button, { onClick: () => {
                                                if (!runId)
                                                    return;
                                                void runMutation(() => apiCallOrThrow('/api/marketing_automation/migrations/execute', {
                                                    method: 'POST', headers: { 'content-type': 'application/json' },
                                                    body: JSON.stringify({ id: runId }),
                                                })).then(() => { setConfirmOpen(false); setStep(3); window.setTimeout(() => setStep(4), 400); });
                                            }, children: t('marketing_automation.migrations.run', 'Run migration') }) })] }) }), _jsx(Dialog, { open: rollbackOpen, onOpenChange: setRollbackOpen, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.migrations.rollback', 'Roll back migration') }) }), _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.migrations.rollbackProtect', 'Imported suppressions stay active.') }) }), _jsx(Textarea, { value: reason, onChange: (event) => setReason(event.target.value) }), _jsx(DialogFooter, { children: _jsx(Button, { variant: "destructive", disabled: reason.trim().length < 3, onClick: () => {
                                                if (!runId)
                                                    return;
                                                void runMutation(() => apiCallOrThrow(`/api/marketing_automation/migrations/${runId}/rollback`, {
                                                    method: 'POST', headers: { 'content-type': 'application/json' },
                                                    body: JSON.stringify({ reason }),
                                                })).then(() => setRollbackOpen(false));
                                            }, children: t('marketing_automation.migrations.confirmRollback', 'Confirm rollback') }) })] }) }), _jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsx("span", { className: "sr-only", children: t('marketing_automation.migrations.title', 'Migration Studio') }) }), _jsx(TooltipContent, { children: t('marketing_automation.migrations.subtitle', 'Safe migration from Klaviyo, Mailchimp, Brevo and HubSpot — always suppression-first.') })] })] })] }) }));
}
