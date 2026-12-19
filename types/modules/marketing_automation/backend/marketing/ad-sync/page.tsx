'use client';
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
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
type Connection = {
    platform: string;
    status: string;
    accountLabel: string | null;
    lastError: string | null;
};
type Rule = {
    id: string;
    segmentName: string | null;
    platform: string;
    mode: string;
    status: string;
    lastRunAt: string | null;
};
type Run = {
    id: string;
    ruleId: string;
    addedCount: number;
    removedCount: number;
    filteredCount: number;
    matchRate: string | null;
    status: string;
    createdAt: string;
    error: string | null;
};
type Payload = {
    connections: Connection[];
    rules: Rule[];
    runs: Run[];
    segments: Array<{
        id: string;
        name: string;
    }>;
};
function platformLabel(t: (key: string, fallback: string) => string, platform: string): string {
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
function connectionStatusLabel(t: (key: string, fallback: string) => string, status: string): string {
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
function ruleStatusLabel(t: (key: string, fallback: string) => string, status: string): string {
    if (status === 'draft')
        return t('marketing_automation.v09.adSync.status.draft', 'Draft');
    if (status === 'active')
        return t('marketing_automation.v09.adSync.status.active', 'Active');
    if (status === 'paused')
        return t('marketing_automation.v09.adSync.status.paused', 'Paused');
    return status;
}
function modeLabel(t: (key: string, fallback: string) => string, mode: string): string {
    if (mode === 'include')
        return t('marketing_automation.v09.adSync.include', 'Include');
    if (mode === 'suppress')
        return t('marketing_automation.v09.adSync.suppress', 'Suppress');
    return mode;
}
function runStatusLabel(t: (key: string, fallback: string) => string, status: string): string {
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
    const [data, setData] = React.useState<Payload | null>(null);
    const [open, setOpen] = React.useState(false);
    const [segmentId, setSegmentId] = React.useState('');
    const [platform, setPlatform] = React.useState('meta');
    const [mode, setMode] = React.useState<'include' | 'suppress'>('include');
    const [excludeBuyers, setExcludeBuyers] = React.useState(true);
    const [excludeHoldout, setExcludeHoldout] = React.useState(true);
    const [excludeDebtors, setExcludeDebtors] = React.useState(false);
    const [funnel, setFunnel] = React.useState<{
        inSegment: number;
        withAdsConsent: number;
        afterExclusions: number;
        toSend: number;
    } | null>(null);
    const [step, setStep] = React.useState(0);
    const [webhookOpen, setWebhookOpen] = React.useState(false);
    const [webhookUrl, setWebhookUrl] = React.useState('');
    const [webhookSecret, setWebhookSecret] = React.useState('');
    const [webhookError, setWebhookError] = React.useState<string | null>(null);
    const load = React.useCallback(async () => {
        const result = await apiCall<Payload>('/api/marketing_automation/ad-sync');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const activateRule = React.useCallback(async (ruleId: string) => {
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
    const runRule = React.useCallback(async (ruleId: string) => {
        await runMutation(() => apiCallOrThrow(`/api/marketing_automation/ad-sync/rules/${ruleId}/run`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({}),
        }));
        await load();
    }, [load, runMutation]);
    const ruleColumns = React.useMemo<ColumnDef<Rule>[]>(() => [
        { accessorKey: 'segmentName', header: t('marketing_automation.v09.adSync.segment', 'Source segment') },
        { accessorKey: 'platform', header: t('marketing_automation.v09.adSync.platform', 'Destination'), cell: ({ row }) => platformLabel(t, row.original.platform) },
        { accessorKey: 'mode', header: t('marketing_automation.v09.adSync.mode', 'Mode'), cell: ({ row }) => modeLabel(t, row.original.mode) },
        { accessorKey: 'status', header: t('marketing_automation.v09.adSync.status', 'Status'), cell: ({ row }) => ruleStatusLabel(t, row.original.status) },
        { accessorKey: 'lastRunAt', header: t('marketing_automation.v09.adSync.when', 'When'), cell: ({ row }) => row.original.lastRunAt ? (formatDateTime(row.original.lastRunAt) ?? '') : '—' },
        {
            id: 'actions',
            header: t('marketing_automation.v09.adSync.actions', 'Actions'),
            cell: ({ row }) => (<RowActions items={[
                    ...(row.original.status === 'draft' ? [{ id: 'activate', label: t('marketing_automation.v09.adSync.activate', 'Activate'), onSelect: () => { void activateRule(row.original.id); } }] : []),
                    ...(row.original.status === 'active' ? [{ id: 'run', label: t('marketing_automation.v09.adSync.runNow', 'Run now'), onSelect: () => { void runRule(row.original.id); } }] : []),
                ]}/>),
        },
    ], [activateRule, runRule, t]);
    const runColumns = React.useMemo<ColumnDef<Run>[]>(() => [
        { accessorKey: 'createdAt', header: t('marketing_automation.v09.adSync.when', 'When'), cell: ({ row }) => formatDateTime(row.original.createdAt) ?? '' },
        { accessorKey: 'addedCount', header: t('marketing_automation.v09.adSync.added', 'Added') },
        { accessorKey: 'removedCount', header: t('marketing_automation.v09.adSync.removed', 'Removed') },
        { accessorKey: 'filteredCount', header: t('marketing_automation.v09.adSync.filtered', 'Filtered') },
        { accessorKey: 'status', header: t('marketing_automation.v09.adSync.status', 'Status'), cell: ({ row }) => runStatusLabel(t, row.original.status) },
    ], [t]);
    if (!data)
        return <Page><PageBody><Spinner /></PageBody></Page>;
    const connectPlatform = (connection: Connection) => {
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
    return (<Page>
      <PageBody>
        <MarketingSubNav items={AUDIENCE_TABS}/>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold">{t('marketing_automation.v09.adSync.title', 'Paid ad audiences')}</h1>
          <Button type="button" onClick={() => { setOpen(true); setStep(0); }}>{t('marketing_automation.v09.adSync.newRule', 'New sync rule')}</Button>
        </div>
        <div className="mb-4 grid gap-3 md:grid-cols-4">
          {data.connections.map((connection) => (<div key={connection.platform} className="rounded-md border border-border p-3">
              <div className="font-medium">{platformLabel(t, connection.platform)}</div>
              <StatusBadge variant={connection.status === 'connected' ? 'success' : connection.status === 'error' || connection.status === 'expired' ? 'error' : 'neutral'}>
                {connectionStatusLabel(t, connection.status)}
              </StatusBadge>
              <div className="mt-2 flex gap-2">
                {connection.status === 'connected' ? (<Button size="sm" variant="outline" onClick={() => void runMutation(() => apiCallOrThrow('/api/marketing_automation/ad-sync/connections', {
                    method: 'POST', headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ platform: connection.platform, action: 'disconnect' }),
                })).then(() => load())}>{t('marketing_automation.v09.adSync.disconnect', 'Disconnect')}</Button>) : (<Button size="sm" variant="outline" onClick={() => connectPlatform(connection)}>{t('marketing_automation.v09.adSync.connect', 'Connect')}</Button>)}
              </div>
              {connection.lastError ? <Alert status="error"><AlertDescription>{connection.lastError}</AlertDescription></Alert> : null}
            </div>))}
        </div>
        <DataTable title={t('marketing_automation.v09.adSync.rules', 'Active sync rules')} columns={ruleColumns} data={data.rules}/>
        <DataTable title={t('marketing_automation.v09.adSync.history', 'Delta sync history')} columns={runColumns} data={data.runs}/>
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent>
            <SheetHeader><SheetTitle>{t('marketing_automation.v09.adSync.newRule', 'New sync rule')}</SheetTitle></SheetHeader>
            <div className="mt-4 space-y-3">
              <div className="flex gap-2">
                {[0, 1, 2].map((index) => (<Button key={index} size="sm" variant={step === index ? 'default' : 'outline'} onClick={() => setStep(index)}>{index + 1}</Button>))}
              </div>
              {step === 0 ? (<Select value={segmentId} onValueChange={setSegmentId}>
                  <SelectTrigger><SelectValue placeholder={t('marketing_automation.v09.adSync.pickSegment', 'Choose a segment')}/></SelectTrigger>
                  <SelectContent>
                    {data.segments.map((segment) => <SelectItem key={segment.id} value={segment.id}>{segment.name}</SelectItem>)}
                  </SelectContent>
                </Select>) : null}
              {step === 1 ? (<>
                  <Select value={platform} onValueChange={setPlatform}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="meta">{platformLabel(t, 'meta')}</SelectItem>
                      <SelectItem value="google">{platformLabel(t, 'google')}</SelectItem>
                      <SelectItem value="linkedin">{platformLabel(t, 'linkedin')}</SelectItem>
                      <SelectItem value="webhook">{platformLabel(t, 'webhook')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <RadioGroup value={mode} onValueChange={(value) => setMode(value as 'include' | 'suppress')}>
                    <label className="flex items-center gap-2 text-sm"><Radio value="include"/>{t('marketing_automation.v09.adSync.include', 'Include')}</label>
                    <label className="flex items-center gap-2 text-sm"><Radio value="suppress"/>{t('marketing_automation.v09.adSync.suppress', 'Suppress')}</label>
                  </RadioGroup>
                </>) : null}
              {step === 2 ? (<>
                  <label className="flex items-center justify-between gap-2 text-sm">{t('marketing_automation.v09.adSync.excludeBuyers', 'Exclude recent buyers')}<Switch checked={excludeBuyers} onCheckedChange={setExcludeBuyers}/></label>
                  <label className="flex items-center justify-between gap-2 text-sm">{t('marketing_automation.v09.adSync.excludeHoldout', 'Exclude holdout members')}<Switch checked={excludeHoldout} onCheckedChange={setExcludeHoldout}/></label>
                  <label className="flex items-center justify-between gap-2 text-sm">{t('marketing_automation.v09.adSync.excludeDebtors', 'Exclude overdue invoices')}<Switch checked={excludeDebtors} onCheckedChange={setExcludeDebtors}/></label>
                  <label className="flex items-center justify-between gap-2 text-sm">
                    {t('marketing_automation.v09.adSync.consentLock', 'Require ads consent and hash with SHA-256')}
                    <Switch checked disabled/>
                  </label>
                  {funnel ? (<div className="space-y-1 text-sm">
                      <div>{funnel.inSegment} → {funnel.withAdsConsent} → {funnel.afterExclusions} → {funnel.toSend}</div>
                      <Progress value={funnel.inSegment ? (funnel.toSend / funnel.inSegment) * 100 : 0}/>
                    </div>) : null}
                </>) : null}
              <div className="flex gap-2">
                <Button type="button" variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)}>{t('marketing_automation.action.back', 'Back')}</Button>
                {step < 2 ? <Button type="button" onClick={() => setStep(step + 1)}>{t('marketing_automation.action.next', 'Next')}</Button> : (<Button type="button" onClick={() => void runMutation(() => apiCallOrThrow<{
                id: string;
                funnel: typeof funnel;
            }>('/api/marketing_automation/ad-sync/rules', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ segmentId, platform, mode, excludeRecentBuyers: excludeBuyers, excludeHoldout, excludeDebtors }),
            })).then(async (result) => {
                setFunnel(result.result?.funnel ?? null);
                await load();
            })}>{t('marketing_automation.v09.adSync.saveDraft', 'Save draft rule')}</Button>)}
              </div>
            </div>
          </SheetContent>
        </Sheet>
        <Dialog open={webhookOpen} onOpenChange={setWebhookOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('marketing_automation.v09.adSync.webhookConnect', 'Connect signed webhook')}</DialogTitle>
              <DialogDescription>{t('marketing_automation.v09.adSync.webhookHelp', 'Audience deltas are posted to this HTTPS endpoint and signed with the secret.')}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>{t('marketing_automation.v09.adSync.webhookUrl', 'Webhook URL')}</Label>
                <Input value={webhookUrl} onChange={(event) => setWebhookUrl(event.target.value)} placeholder="https://"/>
              </div>
              <div>
                <Label>{t('marketing_automation.v09.adSync.webhookSecret', 'Webhook secret')}</Label>
                <Input type="password" value={webhookSecret} onChange={(event) => setWebhookSecret(event.target.value)}/>
              </div>
              {webhookError ? <Alert status="error"><AlertDescription>{webhookError}</AlertDescription></Alert> : null}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setWebhookOpen(false)}>{t('marketing_automation.action.cancel', 'Cancel')}</Button>
              <Button type="button" onClick={submitWebhook}>{t('marketing_automation.v09.adSync.connect', 'Connect')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {ConfirmDialogElement}
      </PageBody>
    </Page>);
}
