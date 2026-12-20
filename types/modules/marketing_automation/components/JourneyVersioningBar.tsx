'use client';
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
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
type Version = {
    id: string;
    versionNumber: number;
    status: string;
    canaryPercent: number;
    shadowEnabled: boolean;
    activeRuns: number;
    createdAt: string;
    changeSummary: string | null;
};
type Persona = {
    id: string;
    fallback: string;
    decision: string;
    reasonCode: string;
    path: string[];
};
type ShadowItem = {
    id: string;
    recipient: string;
    decision: string;
    reasonCode: string | null;
    plannedSendAt: string | null;
};
function formatWhen(value: string | null | undefined): string {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export function JourneyVersioningBar({ campaignId }: {
    campaignId: string;
}) {
    const t = useT();
    const runMutation = useMarketingMutation('journey-versioning', campaignId);
    const [versions, setVersions] = React.useState<Version[]>([]);
    const [selected, setSelected] = React.useState('');
    const [historyOpen, setHistoryOpen] = React.useState(false);
    const [personaOpen, setPersonaOpen] = React.useState(false);
    const [shadowOpen, setShadowOpen] = React.useState(false);
    const [diffOpen, setDiffOpen] = React.useState(false);
    const [canaryOpen, setCanaryOpen] = React.useState(false);
    const [rollbackOpen, setRollbackOpen] = React.useState(false);
    const [reason, setReason] = React.useState('');
    const [personas, setPersonas] = React.useState<Persona[]>([]);
    const [shadow, setShadow] = React.useState<{
        kpis: {
            wouldSend: number;
            stopped: number;
            renderErrors: number;
        };
        items: ShadowItem[];
    } | null>(null);
    const [diff, setDiff] = React.useState<Array<{
        id: string;
        change: string;
        label: string;
        details: string[];
    }>>([]);
    const [canary, setCanary] = React.useState('0');
    const load = React.useCallback(() => {
        void apiCall<{
            items: Version[];
        }>(`/api/marketing_automation/journeys/${campaignId}/versions`).then((result) => {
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
    const statusLabel = (status: string, percent: number) => {
        if (status === 'canary')
            return t('marketing_automation.journeys.versioning.canaryBadge', 'Canary') + ` ${percent}%`;
        if (status === 'live')
            return t('marketing_automation.journeys.versioning.live', 'Live');
        if (status === 'archived')
            return t('marketing_automation.journeys.versioning.archived', 'Archived');
        return t('marketing_automation.journeys.versioning.draft', 'Draft');
    };
    const reasonLabel = (code: string | null) => {
        const map: Record<string, string> = {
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
    const shadowColumns = React.useMemo<ColumnDef<ShadowItem>[]>(() => [
        { accessorKey: 'recipient', header: t('marketing_automation.journeys.shadow.recipient', 'Recipient') },
        { id: 'decision', header: t('marketing_automation.journeys.shadow.decision', 'Decision'), cell: ({ row }) => reasonLabel(row.original.reasonCode) },
        { id: 'when', header: t('marketing_automation.journeys.shadow.planned', 'Planned send'), cell: ({ row }) => formatWhen(row.original.plannedSendAt) },
    ], [t]);
    return (<TooltipProvider>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2" data-tour="marketing_automation.journey.version-bar">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Select value={current?.id ?? ''} onValueChange={setSelected}>
            <SelectTrigger className="w-56"><SelectValue placeholder={t('marketing_automation.journeys.versioning.select', 'Select a version')}/></SelectTrigger>
            <SelectContent>
              {versions.map((version) => (<SelectItem key={version.id} value={version.id}>
                  v{version.versionNumber} · {statusLabel(version.status, version.canaryPercent)}
                </SelectItem>))}
            </SelectContent>
          </Select>
          <Button size="sm" variant="outline" onClick={() => setHistoryOpen(true)}>{t('marketing_automation.journeys.versioning.history', 'Version history')}</Button>
          <Button size="sm" variant="outline" onClick={() => {
            if (!live || !current)
                return;
            void apiCall<{
                nodes: typeof diff;
            }>(`/api/marketing_automation/journeys/${campaignId}/versions/diff?from=${live.id}&to=${current.id}`).then((result) => {
                if (result.ok && result.result) {
                    setDiff(result.result.nodes ?? []);
                    setDiffOpen(true);
                }
            });
        }}>{t('marketing_automation.journeys.versioning.diff', 'Compare diff')}</Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={shadowOn} onCheckedChange={(enabled) => {
            void runMutation(() => apiCallOrThrow(`/api/marketing_automation/journeys/${campaignId}/versions/shadow-run`, {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ enabled, versionId: current?.id }),
            })).then(() => load());
        }}/>
            {t('marketing_automation.journeys.shadow.toggle', 'Shadow-run')}
          </label>
          <Button size="sm" variant="outline" onClick={() => setPersonaOpen(true)}>{t('marketing_automation.journeys.personas.open', 'Persona simulator')}</Button>
          <Button size="sm" variant="outline" onClick={() => setCanaryOpen(true)}>{t('marketing_automation.journeys.canary.open', 'Canary rollout')}</Button>
          <Button size="sm" variant="destructive" onClick={() => setRollbackOpen(true)}>{t('marketing_automation.journeys.canary.rollback', 'Immediate rollback')}</Button>
        </div>
      </div>
      {shadowOn ? (<Alert className="mb-3">
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{t('marketing_automation.journeys.shadow.banner', 'SIMULATION MODE — 0 real sends. Live triggers record decisions without touching fatigue or attribution.')}</span>
            <Button size="sm" variant="outline" onClick={() => {
                void apiCall<NonNullable<typeof shadow>>(`/api/marketing_automation/journeys/${campaignId}/versions/shadow-entries`).then((result) => {
                    if (result.ok && result.result) {
                        setShadow(result.result);
                        setShadowOpen(true);
                    }
                });
            }}>{t('marketing_automation.journeys.shadow.log', 'Simulation log')}</Button>
          </AlertDescription>
        </Alert>) : null}

      <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
        <SheetContent>
          <SheetHeader><SheetTitle>{t('marketing_automation.journeys.versioning.history', 'Version history')}</SheetTitle></SheetHeader>
          <div className="space-y-2 p-4">
            {versions.map((version) => (<div key={version.id} className="rounded-md border border-border p-3 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 font-medium">v{version.versionNumber}</div>
                  <Badge className="shrink-0 whitespace-nowrap">{statusLabel(version.status, version.canaryPercent)}</Badge>
                </div>
                <div className="text-muted-foreground">{formatWhen(version.createdAt)}</div>
                <div>{t('marketing_automation.journeys.versioning.activeRuns', 'Active runs finish on this version')}: {version.activeRuns}</div>
              </div>))}
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={personaOpen} onOpenChange={setPersonaOpen}>
        <SheetContent>
          <SheetHeader><SheetTitle>{t('marketing_automation.journeys.personas.title', 'Persona simulator')}</SheetTitle></SheetHeader>
          <div className="space-y-3 p-4">
            <Button onClick={() => {
            void apiCallOrThrow<{
                items: Persona[];
            }>(`/api/marketing_automation/journeys/${campaignId}/versions/simulate-personas`, {
                method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}),
            }).then((result) => setPersonas(result.result?.items ?? []));
        }}>{t('marketing_automation.journeys.personas.runAll', 'Run all 6 personas')}</Button>
            <div className="grid grid-cols-1 gap-2">
              {personas.map((persona) => (<div key={persona.id} className="rounded-md border border-border p-3 text-sm">
                  <div className="font-medium">{persona.fallback}</div>
                  <div>{reasonLabel(persona.reasonCode)}</div>
                </div>))}
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={shadowOpen} onOpenChange={setShadowOpen}>
        <SheetContent>
          <SheetHeader><SheetTitle>{t('marketing_automation.journeys.shadow.log', 'Simulation log')}</SheetTitle></SheetHeader>
          <div className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-3">
            <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.journeys.shadow.wouldSend', 'Virtually sent')}</div><div className="tabular-nums">{shadow?.kpis.wouldSend ?? 0}</div></div>
            <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.journeys.shadow.stopped', 'Stopped by guardrails')}</div><div className="tabular-nums">{shadow?.kpis.stopped ?? 0}</div></div>
            <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.journeys.shadow.errors', 'Render errors')}</div><div className="tabular-nums">{shadow?.kpis.renderErrors ?? 0}</div></div>
          </div>
          <div className="overflow-x-auto p-4">
            <DataTable columns={shadowColumns} data={shadow?.items ?? []}/>
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={diffOpen} onOpenChange={setDiffOpen}>
        <SheetContent>
          <SheetHeader><SheetTitle>{t('marketing_automation.journeys.versioning.diff', 'Compare diff')}</SheetTitle></SheetHeader>
          <div className="space-y-2 p-4">
            {diff.length === 0 ? (<p className="text-sm text-muted-foreground">{t('marketing_automation.journeys.versioning.diffEmpty', 'These two versions have no node differences.')}</p>) : diff.map((node) => (<div key={node.id} className="rounded-md border p-3 text-sm">
                <Badge>{node.change === 'added' ? t('marketing_automation.journeys.versioning.added', 'Added') : node.change === 'removed' ? t('marketing_automation.journeys.versioning.removed', 'Removed') : t('marketing_automation.journeys.versioning.changed', 'Changed')}</Badge>
                <div className="mt-1 font-medium">{node.label}</div>
                {node.details.map((detail) => <div key={detail}>{detail}</div>)}
              </div>))}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={canaryOpen} onOpenChange={setCanaryOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('marketing_automation.journeys.canary.title', 'Canary rollout')}</DialogTitle></DialogHeader>
          <SegmentedControl value={canary} onValueChange={setCanary} aria-label={t('marketing_automation.journeys.canary.title', 'Canary rollout')}>
            {['0', '5', '25', '50', '100'].map((value) => <SegmentedControlItem key={value} value={value}>{value}%</SegmentedControlItem>)}
          </SegmentedControl>
          <p className="text-sm text-muted-foreground">{t('marketing_automation.journeys.canary.hint', 'Assignment is deterministic. Active runs finish on their original version.')}</p>
          <DialogFooter>
            <Button onClick={() => {
            if (!current)
                return;
            void runMutation(() => apiCallOrThrow(`/api/marketing_automation/journeys/${campaignId}/versions/canary`, {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ versionId: current.id, percent: Number(canary) }),
            })).then(() => { setCanaryOpen(false); load(); });
        }}>{t('marketing_automation.journeys.canary.apply', 'Apply canary weight')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={rollbackOpen} onOpenChange={setRollbackOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{t('marketing_automation.journeys.canary.rollback', 'Immediate rollback')}</DialogTitle></DialogHeader>
          <Textarea value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t('marketing_automation.journeys.canary.reason', 'Reason recorded in the action log')}/>
          <DialogFooter>
            <Button variant="destructive" disabled={reason.trim().length < 3} onClick={() => {
            if (!live)
                return;
            void runMutation(() => apiCallOrThrow(`/api/marketing_automation/journeys/${campaignId}/versions/rollback`, {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ liveVersionId: live.id, reason }),
            })).then(() => { setRollbackOpen(false); load(); });
        }}>{t('marketing_automation.journeys.canary.rollbackNow', 'Roll back now')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Tooltip>
        <TooltipTrigger asChild><span className="sr-only">{t('marketing_automation.journeys.versioning.history', 'Version history')}</span></TooltipTrigger>
        <TooltipContent>{t('marketing_automation.journeys.versioning.hint', 'Draft, live and canary versions stay pinned on in-flight runs.')}</TooltipContent>
      </Tooltip>
    </TooltipProvider>);
}
