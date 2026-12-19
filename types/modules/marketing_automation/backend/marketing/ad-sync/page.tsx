'use client';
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
export default function AdSyncPage() {
    const t = useT();
    const runMutation = useMarketingMutation('ad-sync');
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
    const load = React.useCallback(async () => {
        const result = await apiCall<Payload>('/api/marketing_automation/ad-sync');
        if (result.ok && result.result)
            setData(result.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const ruleColumns = React.useMemo<ColumnDef<Rule>[]>(() => [
        { accessorKey: 'segmentName', header: t('marketing_automation.v09.adSync.segment', 'Source segment') },
        { accessorKey: 'platform', header: t('marketing_automation.v09.adSync.platform', 'Destination') },
        { accessorKey: 'mode', header: t('marketing_automation.v09.adSync.mode', 'Mode') },
        { accessorKey: 'status', header: t('marketing_automation.v09.adSync.status', 'Status') },
    ], [t]);
    const runColumns = React.useMemo<ColumnDef<Run>[]>(() => [
        { accessorKey: 'createdAt', header: t('marketing_automation.v09.adSync.when', 'When') },
        { accessorKey: 'addedCount', header: t('marketing_automation.v09.adSync.added', 'Added') },
        { accessorKey: 'removedCount', header: t('marketing_automation.v09.adSync.removed', 'Removed') },
        { accessorKey: 'filteredCount', header: t('marketing_automation.v09.adSync.filtered', 'Filtered') },
        { accessorKey: 'status', header: t('marketing_automation.v09.adSync.status', 'Status') },
    ], [t]);
    if (!data)
        return <Page><PageBody><Spinner /></PageBody></Page>;
    return (<Page>
      <PageBody>
        <MarketingSubNav items={AUDIENCE_TABS}/>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold">{t('marketing_automation.v09.adSync.title', 'Paid ad audiences')}</h1>
          <Button type="button" onClick={() => { setOpen(true); setStep(0); }}>{t('marketing_automation.v09.adSync.newRule', 'New sync rule')}</Button>
        </div>
        <div className="mb-4 grid gap-3 md:grid-cols-4">
          {data.connections.map((connection) => (<div key={connection.platform} className="rounded-md border border-border p-3">
              <div className="font-medium">{connection.platform}</div>
              <StatusBadge variant={connection.status === 'connected' ? 'success' : connection.status === 'error' || connection.status === 'expired' ? 'error' : 'neutral'}>
                {connection.status}
              </StatusBadge>
              <div className="mt-2 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => void runMutation(() => apiCallOrThrow('/api/marketing_automation/ad-sync/connections', {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ platform: connection.platform, action: 'connect' }),
            })).then(() => load())}>{t('marketing_automation.v09.adSync.connect', 'Connect')}</Button>
                <Button size="sm" variant="outline" onClick={() => void runMutation(() => apiCallOrThrow('/api/marketing_automation/ad-sync/connections', {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ platform: connection.platform, action: 'disconnect' }),
            })).then(() => load())}>{t('marketing_automation.v09.adSync.disconnect', 'Disconnect')}</Button>
              </div>
              {connection.lastError ? <Alert status="error"><AlertDescription>{connection.lastError}</AlertDescription></Alert> : null}
            </div>))}
        </div>
        <DataTable title={t('marketing_automation.v09.adSync.rules', 'Active sync rules')} columns={ruleColumns} data={data.rules}/>
        <h2 className="mb-2 mt-4 text-sm font-medium">{t('marketing_automation.v09.adSync.history', 'Delta sync history')}</h2>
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
                      <SelectItem value="meta">Meta</SelectItem>
                      <SelectItem value="google">Google</SelectItem>
                      <SelectItem value="linkedin">LinkedIn</SelectItem>
                      <SelectItem value="webhook">{t('marketing_automation.v09.adSync.webhook', 'Signed webhook')}</SelectItem>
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
      </PageBody>
    </Page>);
}
