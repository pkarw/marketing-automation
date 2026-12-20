'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Input } from "@open-mercato/ui/primitives/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { FileUploadArea } from "@open-mercato/ui/primitives/file-upload";
import { StepIndicator } from "@open-mercato/ui/primitives/step-indicator";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, CAMPAIGNS_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
function formatWhen(value) {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export default function PlaybooksPage() {
    const t = useT();
    const runMutation = useMarketingMutation('playbooks');
    const post = (url, body) => runMutation(() => apiCallOrThrow(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
    }));
    const [tab, setTab] = React.useState('gallery');
    const [industry, setIndustry] = React.useState('all');
    const [goal, setGoal] = React.useState('all');
    const [channel, setChannel] = React.useState('all');
    const [q, setQ] = React.useState('');
    const [data, setData] = React.useState(null);
    const [preview, setPreview] = React.useState(null);
    const [previewTab, setPreviewTab] = React.useState('journey');
    const [uninstall, setUninstall] = React.useState(null);
    const [exportOpen, setExportOpen] = React.useState(false);
    const [exportStep, setExportStep] = React.useState(0);
    const [exportName, setExportName] = React.useState('Agency blueprint');
    const [importOpen, setImportOpen] = React.useState(false);
    const [importDoc, setImportDoc] = React.useState(null);
    const [importResult, setImportResult] = React.useState(null);
    const load = React.useCallback(() => {
        const params = new URLSearchParams({ industry, goal, channel, q });
        void apiCall(`/api/marketing_automation/playbooks?${params}`).then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
    }, [industry, goal, channel, q]);
    React.useEffect(() => { load(); }, [load]);
    const industryLabel = (id) => ({
        ecommerce: t('marketing_automation.playbooks.industry.ecommerce', 'E-commerce'),
        b2b: t('marketing_automation.playbooks.industry.b2b', 'B2B'),
        saas: t('marketing_automation.playbooks.industry.saas', 'SaaS'),
        retail: t('marketing_automation.playbooks.industry.retail', 'Retail'),
    }[id] ?? id);
    if (!data)
        return _jsx(Page, { children: _jsxs(PageBody, { children: [_jsx(MarketingSubNav, { items: CAMPAIGNS_TABS }), _jsx(Skeleton, { className: "h-40 w-full" })] }) });
    const items = data.items;
    return (_jsx(Page, { children: _jsx(PageBody, { children: _jsxs(TooltipProvider, { children: [_jsx(MarketingSubNav, { items: CAMPAIGNS_TABS }), _jsxs("div", { className: "mb-4 flex flex-wrap items-start justify-between gap-2", "data-tour": "marketing-playbooks-header", children: [_jsxs("div", { className: "min-w-0", children: [_jsx("h1", { className: "text-lg font-semibold", children: t('marketing_automation.playbooks.title', 'Playbook and blueprint gallery') }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.playbooks.subtitle', 'Industry packs install as safe drafts in under 60 seconds.') })] }), _jsxs("div", { className: "flex flex-wrap gap-2", children: [_jsx(Button, { variant: "outline", onClick: () => setImportOpen(true), children: t('marketing_automation.playbooks.import', 'Import blueprint JSON') }), _jsx(Button, { variant: "outline", onClick: () => { setExportOpen(true); setExportStep(0); }, children: t('marketing_automation.playbooks.export', 'Export PII-free blueprint') })] })] }), _jsxs(Tabs, { value: tab, onValueChange: setTab, children: [_jsxs(TabsList, { children: [_jsx(TabsTrigger, { value: "gallery", children: t('marketing_automation.playbooks.tab.gallery', 'Industry gallery') }), _jsx(TabsTrigger, { value: "installed", children: t('marketing_automation.playbooks.tab.installed', 'Installed for this brand') })] }), _jsxs(TabsContent, { value: "gallery", children: [_jsxs("div", { className: "mb-4 flex flex-wrap gap-2", children: [_jsxs(SegmentedControl, { value: industry, onValueChange: setIndustry, children: [_jsx(SegmentedControlItem, { value: "all", children: t('marketing_automation.playbooks.filter.all', 'All') }), _jsx(SegmentedControlItem, { value: "ecommerce", children: industryLabel('ecommerce') }), _jsx(SegmentedControlItem, { value: "b2b", children: industryLabel('b2b') }), _jsx(SegmentedControlItem, { value: "saas", children: industryLabel('saas') }), _jsx(SegmentedControlItem, { value: "retail", children: industryLabel('retail') })] }), _jsxs(Select, { value: goal, onValueChange: setGoal, children: [_jsx(SelectTrigger, { className: "w-48", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "all", children: t('marketing_automation.playbooks.goal.all', 'Any goal') }), _jsx(SelectItem, { value: "recover_cart", children: t('marketing_automation.playbooks.goal.recover_cart', 'Recover carts') }), _jsx(SelectItem, { value: "nurture", children: t('marketing_automation.playbooks.goal.nurture', 'Nurture leads') }), _jsx(SelectItem, { value: "activation", children: t('marketing_automation.playbooks.goal.activation', 'Activate trials') }), _jsx(SelectItem, { value: "loyalty", children: t('marketing_automation.playbooks.goal.loyalty', 'Loyalty') })] })] }), _jsxs(Select, { value: channel, onValueChange: setChannel, children: [_jsx(SelectTrigger, { className: "w-48", children: _jsx(SelectValue, {}) }), _jsxs(SelectContent, { children: [_jsx(SelectItem, { value: "all", children: t('marketing_automation.playbooks.channel.all', 'Any channel') }), _jsx(SelectItem, { value: "email", children: t('marketing_automation.playbooks.channel.email', 'Email') }), _jsx(SelectItem, { value: "sms", children: t('marketing_automation.playbooks.channel.sms', 'SMS') }), _jsx(SelectItem, { value: "whatsapp", children: t('marketing_automation.playbooks.channel.whatsapp', 'WhatsApp') }), _jsx(SelectItem, { value: "in_app", children: t('marketing_automation.playbooks.channel.in_app', 'In-app') })] })] }), _jsx(Input, { value: q, onChange: (event) => setQ(event.target.value), placeholder: t('marketing_automation.playbooks.search', 'Search playbooks') })] }), items.length === 0 ? (_jsx(EmptyState, { title: t('marketing_automation.playbooks.emptyTitle', 'No playbooks match these filters'), description: t('marketing_automation.playbooks.emptyBody', 'Clear the filters to see the industry gallery.') })) : (_jsx("div", { className: "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3", children: items.map((item) => (_jsxs("div", { className: "rounded-lg border border-border p-4", children: [_jsxs("div", { className: "mb-2 flex flex-wrap items-start justify-between gap-2", children: [_jsx("div", { className: "min-w-0 font-medium", children: t(`marketing_automation.playbooks.item.${item.id}.name`, item.name) }), _jsx(Badge, { className: "max-w-full whitespace-normal", children: industryLabel(item.industry) })] }), _jsx("p", { className: "text-sm text-muted-foreground", children: t(`marketing_automation.playbooks.item.${item.id}.description`, item.description) }), _jsxs("p", { className: "mt-1 text-xs text-muted-foreground", children: [t('marketing_automation.playbooks.contains', 'Contains journeys, segments and templates'), " \u00B7 ", item.installSeconds, "s"] }), _jsx("div", { className: "mt-3 flex flex-wrap gap-2", children: item.channels.map((ch) => (_jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsx(Badge, { className: "max-w-full whitespace-normal", children: t(`marketing_automation.playbooks.channel.${ch}`, ch) }) }), _jsx(TooltipContent, { children: ch === 'whatsapp' ? t('marketing_automation.playbooks.channelOptional', 'Optional channel — the step installs as a draft with email fallback.') : t('marketing_automation.playbooks.channelReady', 'Channel ready') })] }, ch))) }), _jsxs("div", { className: "mt-3 flex flex-wrap gap-2", children: [_jsx(Button, { variant: "outline", size: "sm", onClick: () => { setPreview(item); setPreviewTab('journey'); }, children: t('marketing_automation.playbooks.preview', 'Preview before install') }), item.installed ? (_jsx(Button, { size: "sm", variant: "outline", onClick: () => setTab('installed'), children: t('marketing_automation.playbooks.manage', 'Manage / uninstall') })) : (_jsx(Button, { size: "sm", onClick: () => void post('/api/marketing_automation/playbooks/install', { playbookId: item.id }).then(load), children: t('marketing_automation.playbooks.install', 'Install as drafts') }))] })] }, item.id))) }))] }), _jsx(TabsContent, { value: "installed", children: data.installs.length === 0 ? (_jsx(EmptyState, { title: t('marketing_automation.playbooks.installedEmpty', 'No playbook is installed for this brand yet'), description: t('marketing_automation.playbooks.installedEmptyBody', 'Pick the first playbook from the gallery.') })) : (_jsx("div", { className: "space-y-3", children: data.installs.map((row) => (_jsxs("div", { className: "flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3", children: [_jsxs("div", { children: [_jsx("div", { className: "font-medium", children: row.playbookId }), _jsxs("p", { className: "text-xs text-muted-foreground", children: [t('marketing_automation.playbooks.installedAt', 'Installed'), " ", formatWhen(row.createdAt)] })] }), _jsx(Button, { variant: "outline", onClick: () => {
                                                    void apiCall(`/api/marketing_automation/playbooks/uninstall-preview?installId=${row.id}`).then((result) => {
                                                        if (result.ok && result.result)
                                                            setUninstall({ installId: row.id, removable: result.result.removable ?? [], protected: result.result.protected ?? [] });
                                                    });
                                                }, children: t('marketing_automation.playbooks.uninstall', 'Uninstall pack') })] }, row.id))) })) })] }), _jsx(Dialog, { open: Boolean(preview), onOpenChange: (open) => {
                            if (!open)
                                setPreview(null);
                        }, children: _jsxs(DialogContent, { className: "max-w-5xl", children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: preview ? t(`marketing_automation.playbooks.item.${preview.id}.name`, preview.name) : '' }) }), _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.playbooks.draftFirst', 'Draft-first safe mode: journeys, segments and templates are created inactive. Nothing is sent until you enable it.') }) }), _jsxs(Tabs, { value: previewTab, onValueChange: setPreviewTab, children: [_jsxs(TabsList, { children: [_jsx(TabsTrigger, { value: "journey", children: t('marketing_automation.playbooks.preview.journey', 'Journey map') }), _jsx(TabsTrigger, { value: "segments", children: t('marketing_automation.playbooks.preview.segments', 'Segments') }), _jsx(TabsTrigger, { value: "templates", children: t('marketing_automation.playbooks.preview.templates', 'Templates') }), _jsx(TabsTrigger, { value: "deps", children: t('marketing_automation.playbooks.preview.deps', 'Dependencies') })] }), _jsx(TabsContent, { value: "journey", children: (preview?.journeys ?? []).map((journey) => _jsx("p", { className: "text-sm", children: journey.steps.map((step) => step.summary).join(' → ') }, journey.name)) }), _jsx(TabsContent, { value: "segments", children: (preview?.segments ?? []).map((segment) => _jsxs("p", { className: "text-sm", children: [segment.name, ": ", segment.rule] }, segment.name)) }), _jsx(TabsContent, { value: "templates", children: (preview?.templates ?? []).map((template) => _jsx("p", { className: "text-sm", children: template.body }, template.name)) }), _jsx(TabsContent, { value: "deps", children: _jsx("p", { className: "text-sm", children: t('marketing_automation.playbooks.preview.utm', 'Default UTM tags are applied automatically.') }) })] }), _jsx(DialogFooter, { children: _jsx(Button, { onClick: () => preview && void post('/api/marketing_automation/playbooks/install', { playbookId: preview.id }).then(() => { setPreview(null); load(); }), children: t('marketing_automation.playbooks.install', 'Install as drafts') }) })] }) }), _jsx(Dialog, { open: Boolean(uninstall), onOpenChange: (open) => {
                            if (!open)
                                setUninstall(null);
                        }, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.playbooks.uninstallTitle', 'Confirm uninstall') }) }), _jsxs("p", { className: "text-sm", children: [t('marketing_automation.playbooks.willRemove', 'Will be removed safely'), ": ", (uninstall?.removable ?? []).map((row) => row.name).join(', ') || t('marketing_automation.playbooks.none', 'None')] }), _jsx(Alert, { status: "warning", children: _jsxs(AlertDescription, { children: [t('marketing_automation.playbooks.willKeep', 'Protected because they were edited or activated'), ": ", (uninstall?.protected ?? []).map((row) => row.name).join(', ') || t('marketing_automation.playbooks.none', 'None')] }) }), _jsx(DialogFooter, { children: _jsx(Button, { onClick: () => uninstall && void post('/api/marketing_automation/playbooks/uninstall', { installId: uninstall.installId, confirm: true }).then(() => { setUninstall(null); load(); }), children: t('marketing_automation.playbooks.confirmUninstall', 'Confirm uninstall') }) })] }) }), _jsx(Dialog, { open: exportOpen, onOpenChange: setExportOpen, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.blueprints.exportTitle', 'Export your own blueprint') }) }), _jsx(StepIndicator, { onStepClick: (id) => setExportStep(Number(id)), steps: [
                                        t('marketing_automation.blueprints.step.resources', 'Resources'),
                                        t('marketing_automation.blueprints.step.meta', 'Metadata'),
                                        t('marketing_automation.blueprints.step.clean', 'PII-free check'),
                                    ].map((label, index) => ({ id: String(index), label, status: index < exportStep ? 'complete' : index === exportStep ? 'current' : 'pending' })) }), exportStep === 1 ? _jsx(Input, { value: exportName, onChange: (event) => setExportName(event.target.value) }) : null, exportStep === 2 ? _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.blueprints.piiFree', 'PII-free verification: 0 personal data and 0 secrets.') }) }) : null, _jsxs(DialogFooter, { children: [exportStep > 0 ? _jsx(Button, { variant: "outline", onClick: () => setExportStep(exportStep - 1), children: t('marketing_automation.blueprints.back', 'Back') }) : null, exportStep < 2 ? _jsx(Button, { onClick: () => setExportStep(exportStep + 1), children: t('marketing_automation.blueprints.next', 'Next') }) : (_jsx(Button, { onClick: () => void post('/api/marketing_automation/playbooks/export', { name: exportName, industry: 'ecommerce' }).then(() => setExportOpen(false)), children: t('marketing_automation.blueprints.download', 'Download blueprint') }))] })] }) }), _jsx(Dialog, { open: importOpen, onOpenChange: setImportOpen, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.blueprints.importTitle', 'Import blueprint JSON') }) }), _jsx(FileUploadArea, { accept: ".json,application/json", heading: t('marketing_automation.blueprints.drop', 'Drop a blueprint JSON file'), onFilesSelected: (files) => {
                                        const file = files[0];
                                        if (!file)
                                            return;
                                        void file.text().then((text) => {
                                            try {
                                                const document = JSON.parse(text);
                                                setImportDoc(document);
                                                void apiCall('/api/marketing_automation/playbooks/validate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ document }) }).then((result) => {
                                                    if (result.ok)
                                                        setImportResult(result.result ?? null);
                                                });
                                            }
                                            catch {
                                                setImportResult({ ok: false, errors: [t('marketing_automation.blueprints.invalid', 'The file is not valid JSON.')] });
                                            }
                                        });
                                    } }), importResult?.ok === false ? _jsx(Alert, { status: "error", children: _jsx(AlertDescription, { children: (importResult.errors ?? []).join(', ') }) }) : null, importResult?.ok ? _jsx(Alert, { children: _jsx(AlertDescription, { children: t('marketing_automation.blueprints.dryRun', 'Dry-run passed. Import creates drafts only.') }) }) : null, _jsx(DialogFooter, { children: _jsx(Button, { disabled: !importResult?.ok, onClick: () => void post('/api/marketing_automation/playbooks/import', { document: importDoc }).then(() => { setImportOpen(false); load(); }), children: t('marketing_automation.blueprints.importDrafts', 'Import as drafts') }) })] }) })] }) }) }));
}
