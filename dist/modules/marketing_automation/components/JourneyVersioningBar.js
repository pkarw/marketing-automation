'use client';
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import * as React from "react";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@open-mercato/ui/primitives/sheet";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { useMarketingMutation } from "./useMarketingMutation.js";
function formatWhen(value) {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export function JourneyVersioningBar({ campaignId }) {
    const t = useT();
    const runMutation = useMarketingMutation('journey-versioning', campaignId);
    const [versions, setVersions] = React.useState([]);
    const [selected, setSelected] = React.useState('');
    const [historyOpen, setHistoryOpen] = React.useState(false);
    const [personaOpen, setPersonaOpen] = React.useState(false);
    const [shadowOpen, setShadowOpen] = React.useState(false);
    const [diffOpen, setDiffOpen] = React.useState(false);
    const [canaryOpen, setCanaryOpen] = React.useState(false);
    const [rollbackOpen, setRollbackOpen] = React.useState(false);
    const [reason, setReason] = React.useState('');
    const [personas, setPersonas] = React.useState([]);
    const [shadow, setShadow] = React.useState(null);
    const [diff, setDiff] = React.useState([]);
    const [canary, setCanary] = React.useState('0');
    const load = React.useCallback(() => {
        void apiCall(`/api/marketing_automation/journeys/${campaignId}/versions`).then((result) => {
            if (result.ok && result.result?.items) {
                setVersions(result.result.items);
                if (!selected && result.result.items[0])
                    setSelected(result.result.items[0].id);
            }
        });
    }, [campaignId, selected]);
    React.useEffect(() => { load(); }, [load]);
    const current = versions.find((row) => row.id === selected) ?? versions[0];
    const live = versions.find((row) => row.status === 'live') ?? versions[1];
    const shadowOn = Boolean(current?.shadowEnabled);
    const statusLabel = (status, percent) => {
        if (status === 'canary')
            return t('marketing_automation.journeys.versioning.canaryBadge', 'Canary') + ` ${percent}%`;
        if (status === 'live')
            return t('marketing_automation.journeys.versioning.live', 'Live');
        if (status === 'archived')
            return t('marketing_automation.journeys.versioning.archived', 'Archived');
        return t('marketing_automation.journeys.versioning.draft', 'Draft');
    };
    const reasonLabel = (code) => {
        const map = {
            suppression: t('marketing_automation.journeys.shadow.reason.suppression', 'Skipped: suppression'),
            holdout: t('marketing_automation.journeys.shadow.reason.holdout', 'Skipped: global holdout'),
            overdue_invoice: t('marketing_automation.journeys.shadow.reason.invoice', 'Skipped: overdue invoice'),
            out_of_stock: t('marketing_automation.journeys.shadow.reason.stock', 'Skipped: out of stock'),
            fatigue_cap: t('marketing_automation.journeys.shadow.reason.fatigue', 'Skipped: fatigue cap'),
            quiet_hours: t('marketing_automation.journeys.shadow.reason.quiet', 'Deferred: quiet hours'),
            quiet_hours_dst: t('marketing_automation.journeys.shadow.reason.dst', 'Deferred: quiet hours DST'),
            ok: t('marketing_automation.journeys.shadow.reason.send', 'Would send'),
        };
        return map[code ?? ''] ?? t('marketing_automation.journeys.shadow.reason.send', 'Would send');
    };
    const shadowColumns = React.useMemo(() => [
        { accessorKey: 'recipient', header: t('marketing_automation.journeys.shadow.recipient', 'Recipient') },
        { id: 'decision', header: t('marketing_automation.journeys.shadow.decision', 'Decision'), cell: ({ row }) => reasonLabel(row.original.reasonCode) },
        { id: 'when', header: t('marketing_automation.journeys.shadow.planned', 'Planned send'), cell: ({ row }) => formatWhen(row.original.plannedSendAt) },
    ], [t]);
    return (_jsxs(TooltipProvider, { children: [_jsxs("div", { className: "mb-3 flex flex-wrap items-center justify-between gap-2", "data-tour": "marketing_automation.journey.version-bar", children: [_jsxs("div", { className: "flex min-w-0 flex-wrap items-center gap-2", children: [_jsxs(Select, { value: current?.id ?? '', onValueChange: setSelected, children: [_jsx(SelectTrigger, { className: "w-56", children: _jsx(SelectValue, { placeholder: t('marketing_automation.journeys.versioning.select', 'Select a version') }) }), _jsx(SelectContent, { children: versions.map((version) => (_jsxs(SelectItem, { value: version.id, children: ["v", version.versionNumber, " \u00B7 ", statusLabel(version.status, version.canaryPercent)] }, version.id))) })] }), _jsx(Button, { size: "sm", variant: "outline", onClick: () => setHistoryOpen(true), children: t('marketing_automation.journeys.versioning.history', 'Version history') }), _jsx(Button, { size: "sm", variant: "outline", onClick: () => {
                                    if (!live || !current)
                                        return;
                                    void apiCall(`/api/marketing_automation/journeys/${campaignId}/versions/diff?from=${live.id}&to=${current.id}`).then((result) => {
                                        if (result.ok && result.result) {
                                            setDiff(result.result.nodes ?? []);
                                            setDiffOpen(true);
                                        }
                                    });
                                }, children: t('marketing_automation.journeys.versioning.diff', 'Compare diff') })] }), _jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [_jsxs("label", { className: "flex items-center gap-2 text-sm", children: [_jsx(Switch, { checked: shadowOn, onCheckedChange: (enabled) => {
                                            void runMutation(() => apiCallOrThrow(`/api/marketing_automation/journeys/${campaignId}/versions/shadow-run`, {
                                                method: 'POST', headers: { 'content-type': 'application/json' },
                                                body: JSON.stringify({ enabled, versionId: current?.id }),
                                            })).then(() => load());
                                        } }), t('marketing_automation.journeys.shadow.toggle', 'Shadow-run')] }), _jsx(Button, { size: "sm", variant: "outline", onClick: () => setPersonaOpen(true), children: t('marketing_automation.journeys.personas.open', 'Persona simulator') }), _jsx(Button, { size: "sm", variant: "outline", onClick: () => setCanaryOpen(true), children: t('marketing_automation.journeys.canary.open', 'Canary rollout') }), _jsx(Button, { size: "sm", variant: "destructive", onClick: () => setRollbackOpen(true), children: t('marketing_automation.journeys.canary.rollback', 'Immediate rollback') })] })] }), shadowOn ? (_jsx(Alert, { className: "mb-3", children: _jsxs(AlertDescription, { className: "flex flex-wrap items-center justify-between gap-2", children: [_jsx("span", { children: t('marketing_automation.journeys.shadow.banner', 'SIMULATION MODE — 0 real sends. Live triggers record decisions without touching fatigue or attribution.') }), _jsx(Button, { size: "sm", variant: "outline", onClick: () => {
                                void apiCall(`/api/marketing_automation/journeys/${campaignId}/versions/shadow-entries`).then((result) => {
                                    if (result.ok && result.result) {
                                        setShadow(result.result);
                                        setShadowOpen(true);
                                    }
                                });
                            }, children: t('marketing_automation.journeys.shadow.log', 'Simulation log') })] }) })) : null, _jsx(Sheet, { open: historyOpen, onOpenChange: setHistoryOpen, children: _jsxs(SheetContent, { children: [_jsx(SheetHeader, { children: _jsx(SheetTitle, { children: t('marketing_automation.journeys.versioning.history', 'Version history') }) }), _jsx("div", { className: "space-y-2 p-4", children: versions.map((version) => (_jsxs("div", { className: "rounded-md border border-border p-3 text-sm", children: [_jsxs("div", { className: "flex flex-wrap items-start justify-between gap-2", children: [_jsxs("div", { className: "min-w-0 font-medium", children: ["v", version.versionNumber] }), _jsx(Badge, { className: "shrink-0 whitespace-nowrap", children: statusLabel(version.status, version.canaryPercent) })] }), _jsx("div", { className: "text-muted-foreground", children: formatWhen(version.createdAt) }), _jsxs("div", { children: [t('marketing_automation.journeys.versioning.activeRuns', 'Active runs finish on this version'), ": ", version.activeRuns] })] }, version.id))) })] }) }), _jsx(Sheet, { open: personaOpen, onOpenChange: setPersonaOpen, children: _jsxs(SheetContent, { children: [_jsx(SheetHeader, { children: _jsx(SheetTitle, { children: t('marketing_automation.journeys.personas.title', 'Persona simulator') }) }), _jsxs("div", { className: "space-y-3 p-4", children: [_jsx(Button, { onClick: () => {
                                        void apiCallOrThrow(`/api/marketing_automation/journeys/${campaignId}/versions/simulate-personas`, {
                                            method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}),
                                        }).then((result) => setPersonas(result.result?.items ?? []));
                                    }, children: t('marketing_automation.journeys.personas.runAll', 'Run all 6 personas') }), _jsx("div", { className: "grid grid-cols-1 gap-2", children: personas.map((persona) => (_jsxs("div", { className: "rounded-md border border-border p-3 text-sm", children: [_jsx("div", { className: "font-medium", children: persona.fallback }), _jsx("div", { children: reasonLabel(persona.reasonCode) })] }, persona.id))) })] })] }) }), _jsx(Sheet, { open: shadowOpen, onOpenChange: setShadowOpen, children: _jsxs(SheetContent, { children: [_jsx(SheetHeader, { children: _jsx(SheetTitle, { children: t('marketing_automation.journeys.shadow.log', 'Simulation log') }) }), _jsxs("div", { className: "grid grid-cols-1 gap-2 p-4 sm:grid-cols-3", children: [_jsxs("div", { className: "rounded-md border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.journeys.shadow.wouldSend', 'Virtually sent') }), _jsx("div", { className: "tabular-nums", children: shadow?.kpis.wouldSend ?? 0 })] }), _jsxs("div", { className: "rounded-md border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.journeys.shadow.stopped', 'Stopped by guardrails') }), _jsx("div", { className: "tabular-nums", children: shadow?.kpis.stopped ?? 0 })] }), _jsxs("div", { className: "rounded-md border p-3", children: [_jsx("div", { className: "text-xs text-muted-foreground", children: t('marketing_automation.journeys.shadow.errors', 'Render errors') }), _jsx("div", { className: "tabular-nums", children: shadow?.kpis.renderErrors ?? 0 })] })] }), _jsx("div", { className: "overflow-x-auto p-4", children: _jsx(DataTable, { columns: shadowColumns, data: shadow?.items ?? [] }) })] }) }), _jsx(Sheet, { open: diffOpen, onOpenChange: setDiffOpen, children: _jsxs(SheetContent, { children: [_jsx(SheetHeader, { children: _jsx(SheetTitle, { children: t('marketing_automation.journeys.versioning.diff', 'Compare diff') }) }), _jsx("div", { className: "space-y-2 p-4", children: diff.length === 0 ? (_jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.journeys.versioning.diffEmpty', 'These two versions have no node differences.') })) : diff.map((node) => (_jsxs("div", { className: "rounded-md border p-3 text-sm", children: [_jsx(Badge, { children: node.change === 'added' ? t('marketing_automation.journeys.versioning.added', 'Added') : node.change === 'removed' ? t('marketing_automation.journeys.versioning.removed', 'Removed') : t('marketing_automation.journeys.versioning.changed', 'Changed') }), _jsx("div", { className: "mt-1 font-medium", children: node.label }), node.details.map((detail) => _jsx("div", { children: detail }, detail))] }, node.id))) })] }) }), _jsx(Dialog, { open: canaryOpen, onOpenChange: setCanaryOpen, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.journeys.canary.title', 'Canary rollout') }) }), _jsx(SegmentedControl, { value: canary, onValueChange: setCanary, "aria-label": t('marketing_automation.journeys.canary.title', 'Canary rollout'), children: ['0', '5', '25', '50', '100'].map((value) => _jsxs(SegmentedControlItem, { value: value, children: [value, "%"] }, value)) }), _jsx("p", { className: "text-sm text-muted-foreground", children: t('marketing_automation.journeys.canary.hint', 'Assignment is deterministic. Active runs finish on their original version.') }), _jsx(DialogFooter, { children: _jsx(Button, { onClick: () => {
                                    if (!current)
                                        return;
                                    void runMutation(() => apiCallOrThrow(`/api/marketing_automation/journeys/${campaignId}/versions/canary`, {
                                        method: 'POST', headers: { 'content-type': 'application/json' },
                                        body: JSON.stringify({ versionId: current.id, percent: Number(canary) }),
                                    })).then(() => { setCanaryOpen(false); load(); });
                                }, children: t('marketing_automation.journeys.canary.apply', 'Apply canary weight') }) })] }) }), _jsx(Dialog, { open: rollbackOpen, onOpenChange: setRollbackOpen, children: _jsxs(DialogContent, { children: [_jsx(DialogHeader, { children: _jsx(DialogTitle, { children: t('marketing_automation.journeys.canary.rollback', 'Immediate rollback') }) }), _jsx(Textarea, { value: reason, onChange: (event) => setReason(event.target.value), placeholder: t('marketing_automation.journeys.canary.reason', 'Reason recorded in the action log') }), _jsx(DialogFooter, { children: _jsx(Button, { variant: "destructive", disabled: reason.trim().length < 3, onClick: () => {
                                    if (!live)
                                        return;
                                    void runMutation(() => apiCallOrThrow(`/api/marketing_automation/journeys/${campaignId}/versions/rollback`, {
                                        method: 'POST', headers: { 'content-type': 'application/json' },
                                        body: JSON.stringify({ liveVersionId: live.id, reason }),
                                    })).then(() => { setRollbackOpen(false); load(); });
                                }, children: t('marketing_automation.journeys.canary.rollbackNow', 'Roll back now') }) })] }) }), _jsxs(Tooltip, { children: [_jsx(TooltipTrigger, { asChild: true, children: _jsx("span", { className: "sr-only", children: t('marketing_automation.journeys.versioning.history', 'Version history') }) }), _jsx(TooltipContent, { children: t('marketing_automation.journeys.versioning.hint', 'Draft, live and canary versions stay pinned on in-flight runs.') })] })] }));
}
