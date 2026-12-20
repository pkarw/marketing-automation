'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Button } from "@open-mercato/ui/primitives/button";
import { Spinner } from "@open-mercato/ui/primitives/spinner";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { useConfirmDialog } from "@open-mercato/ui/backend/confirm-dialog";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { LineChart, BarChart } from "@open-mercato/ui/backend/charts";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Label } from "@open-mercato/ui/primitives/label";
import { Radio, RadioGroup } from "@open-mercato/ui/primitives/radio";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@open-mercato/ui/primitives/sheet";
import { SenderPoolsPanel } from "../../../components/SenderPoolsPanel.js";
type Dashboard = {
    bounceRate: number;
    complaintRate: number;
    complaintLevel: 'ok' | 'warning' | 'critical';
    activeSuppressions: number;
    delivered30d: number;
    suppressions: Array<{
        id: string;
        email: string;
        reason: string;
        source: string;
        createdAt: string;
    }>;
    events: Array<{
        id: string;
        provider: string;
        kind: string;
        createdAt: string;
    }>;
    webhooks: {
        resend: string;
        postmark: string;
        ses: string;
    };
};
export default function DeliverabilityPage() {
    const t = useT();
    const { confirm, ConfirmDialogElement } = useConfirmDialog();
    const runMutation = useMarketingMutation('deliverability');
    const [data, setData] = React.useState<Dashboard | null>(null);
    const [failed, setFailed] = React.useState(false);
    const [tab, setTab] = React.useState('overview');
    const [warmup, setWarmup] = React.useState<{
        channels: Array<{
            id: string;
            label: string;
        }>;
        active: {
            id: string;
            status: string;
            dayIndex: number;
            limit: number;
            sent: number;
            remaining: number;
            brakeReason: string | null;
        } | null;
        series: Array<{
            day: string;
            limit: number;
            sent: number;
            bounceRate: number;
            spamRate: number;
        }>;
        plans: Array<{
            id: string;
            channelLabel: string;
            status: string;
            dayIndex: number;
            days: number;
            prioritizeEngaged: boolean;
        }>;
    } | null>(null);
    const [sunset, setSunset] = React.useState<{
        policy: {
            enabled: boolean;
            inactiveDays: number;
            minCampaigns: number;
            ignoreAppleMpp: boolean;
            excludeRecentBuyersDays: number;
            excludeVip: boolean;
            excludeOpenDeal: boolean;
            winbackCampaignId: string | null;
            winbackDays: number;
            afterWinback: string;
        };
        preview: {
            matched: number;
            base: number;
            sample?: string[];
        };
        campaigns: Array<{
            id: string;
            name: string;
        }>;
    } | null>(null);
    const [sunsetPreview, setSunsetPreview] = React.useState<{
        matched: number;
        base: number;
    } | null>(null);
    const [sheetOpen, setSheetOpen] = React.useState(false);
    const [channelId, setChannelId] = React.useState('');
    const [profile, setProfile] = React.useState('standard');
    const load = React.useCallback(async () => {
        const result = await apiCall<Dashboard>('/api/marketing_automation/deliverability');
        if (result.ok && result.result)
            setData(result.result);
        else
            setFailed(true);
        const warmupResult = await apiCall<typeof warmup>('/api/marketing_automation/deliverability/warmup');
        if (warmupResult.ok && warmupResult.result)
            setWarmup(warmupResult.result);
        const sunsetResult = await apiCall<typeof sunset>('/api/marketing_automation/deliverability/sunset');
        if (sunsetResult.ok && sunsetResult.result)
            setSunset(sunsetResult.result);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    if (failed)
        return <Page><PageBody><Alert status="error"><AlertDescription>{t('marketing_automation.deliverability.loadFailed', 'Could not load deliverability.')}</AlertDescription></Alert></PageBody></Page>;
    if (!data)
        return <Page><PageBody><Spinner /></PageBody></Page>;
    const pct = (value: number) => `${(value * 100).toFixed(2)}%`;
    return (<Page>
      <PageBody>
        <MarketingSubNav items={SETTINGS_TABS}/>
        <h1 className="mb-3 text-lg font-semibold">{t('marketing_automation.deliverability.title', 'Deliverability')}</h1>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="overview">{t('marketing_automation.v09.deliverability.overview', 'Reputation overview')}</TabsTrigger>
            <TabsTrigger value="warmup">{t('marketing_automation.v09.warmup.tab', 'Domain warmup')}</TabsTrigger>
            <TabsTrigger value="sunset">{t('marketing_automation.v09.sunset.tab', 'Smart Sunset')}</TabsTrigger>
            <TabsTrigger value="pools">{t('marketing_automation.deliverability.pools.tab', 'Sender pools and BIMI/VMC')}</TabsTrigger>
          </TabsList>
          <TabsContent value="pools">
            <SenderPoolsPanel />
          </TabsContent>
          <TabsContent value="warmup">
            {warmup?.active?.status === 'paused' ? (<Alert status="warning">
                <AlertDescription>
                  {t('marketing_automation.v09.warmup.brake', 'Warmup paused automatically to protect domain reputation.')} {warmup.active.brakeReason}
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability/warmup/${warmup.active?.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'step_down' }) })).then(() => load())}>{t('marketing_automation.v09.warmup.stepDown', 'Lower one stage and resume')}</Button>
                    <Button size="sm" onClick={() => void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability/warmup/${warmup.active?.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'resume' }) })).then(() => load())}>{t('marketing_automation.v09.warmup.resume', 'Resume current stage')}</Button>
                  </div>
                </AlertDescription>
              </Alert>) : null}
            <div className="mb-3 flex justify-end">
              <Button type="button" onClick={() => setSheetOpen(true)}>{t('marketing_automation.v09.warmup.newPlan', 'New warmup plan')}</Button>
            </div>
            {(warmup?.plans ?? []).length > 0 ? (<div className="mb-4 space-y-2">
                {(warmup?.plans ?? []).map((plan) => (<div key={plan.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3 text-sm">
                    <div>
                      <div className="font-medium">{plan.channelLabel}</div>
                      <div className="text-muted-foreground">{t('marketing_automation.v09.warmup.day', 'Day')} {plan.dayIndex + 1} / {plan.days}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge variant={plan.status === 'active' ? 'success' : plan.status === 'paused' ? 'warning' : 'neutral'}>
                        {plan.status === 'active' ? t('marketing_automation.v09.warmup.status.active', 'Active')
                    : plan.status === 'paused' ? t('marketing_automation.v09.warmup.status.paused', 'Paused')
                        : plan.status === 'completed' ? t('marketing_automation.v09.warmup.status.completed', 'Completed')
                            : t('marketing_automation.v09.warmup.status.draft', 'Draft')}
                      </StatusBadge>
                      {plan.status === 'draft' || plan.status === 'paused' ? (<Button size="sm" onClick={() => void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability/warmup/${plan.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: plan.status === 'paused' ? 'resume' : 'activate' }) })).then(() => load())}>
                          {plan.status === 'paused' ? t('marketing_automation.v09.warmup.resume', 'Resume current stage') : t('marketing_automation.v09.warmup.activate', 'Activate')}
                        </Button>) : null}
                      {plan.status === 'active' ? (<Button size="sm" variant="outline" onClick={() => void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability/warmup/${plan.id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'pause' }) })).then(() => load())}>
                          {t('marketing_automation.v09.warmup.pause', 'Pause')}
                        </Button>) : null}
                    </div>
                  </div>))}
              </div>) : null}
            {warmup?.active ? (<div className="space-y-3">
                <div className="text-sm">{t('marketing_automation.v09.warmup.today', 'Today')}: {warmup.active.sent} / {warmup.active.limit}</div>
                <Progress value={warmup.active.limit ? (warmup.active.sent / warmup.active.limit) * 100 : 0}/>
                {warmup.series.length === 0 ? (<EmptyState title={t('marketing_automation.v09.warmup.noSeries', 'No daily warmup history yet. Charts appear after the first sending day.')}/>) : (<>
                    <LineChart data={warmup.series.map((row) => ({ day: row.day, limit: row.limit, spam: row.spamRate * 100 }))} index="day" categories={['limit', 'spam']}/>
                    <BarChart data={warmup.series.map((row) => ({ day: row.day, sent: row.sent }))} index="day" categories={['sent']}/>
                  </>)}
              </div>) : (warmup?.plans ?? []).length === 0 ? <EmptyState title={t('marketing_automation.v09.warmup.empty', 'No warmup plan yet.')}/> : null}
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetContent>
                <SheetHeader><SheetTitle>{t('marketing_automation.v09.warmup.newPlan', 'New warmup plan')}</SheetTitle></SheetHeader>
                <div className="mt-4 space-y-3">
                  <Label>{t('marketing_automation.v09.warmup.channel', 'Sending channel')}</Label>
                  <Select value={channelId} onValueChange={setChannelId}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(warmup?.channels ?? []).map((channel) => <SelectItem key={channel.id} value={channel.id}>{channel.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <RadioGroup value={profile} onValueChange={setProfile}>
                    <label className="flex items-center gap-2 text-sm"><Radio value="conservative"/>{t('marketing_automation.v09.warmup.conservative', 'Conservative (+20% / day)')}</label>
                    <label className="flex items-center gap-2 text-sm"><Radio value="standard"/>{t('marketing_automation.v09.warmup.standard', 'Standard (+35% / day)')}</label>
                  </RadioGroup>
                  <Button type="button" disabled={!channelId} onClick={() => void runMutation(() => apiCallOrThrow<{
            id: string;
        }>('/api/marketing_automation/deliverability/warmup', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ communicationChannelId: channelId, profile }),
        })).then(async (result) => {
            const createdId = result && typeof result === 'object' && 'result' in result ? (result as {
                result?: {
                    id?: string;
                };
            }).result?.id : undefined;
            if (createdId) {
                await runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability/warmup/${createdId}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'activate' }) }));
            }
            setSheetOpen(false);
            await load();
        })}>{t('marketing_automation.v09.warmup.save', 'Create and review')}</Button>
                </div>
              </SheetContent>
            </Sheet>
          </TabsContent>
          <TabsContent value="sunset">
            {sunset ? (<div className="space-y-3 rounded-md border border-border p-4">
                <label className="flex items-center justify-between text-sm">{t('marketing_automation.v09.sunset.enabled', 'Smart Sunset active')}<Switch checked={sunset.policy.enabled} onCheckedChange={(enabled) => void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sunset', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ enabled }) })).then(() => load())}/></label>
                <Label>{t('marketing_automation.v09.sunset.inactiveDays', 'Days without a click or purchase')}</Label>
                <Select value={String(sunset.policy.inactiveDays)} onValueChange={(value) => void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sunset', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ inactiveDays: Number(value) }) })).then(() => load())}>
                  <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="90">90</SelectItem>
                    <SelectItem value="120">120</SelectItem>
                    <SelectItem value="180">180</SelectItem>
                  </SelectContent>
                </Select>
                <label className="flex items-center gap-2 text-sm"><Switch checked={sunset.policy.ignoreAppleMpp} onCheckedChange={(ignoreAppleMpp) => void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sunset', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ignoreAppleMpp }) })).then(() => load())}/>{t('marketing_automation.v09.sunset.mpp', 'Ignore Apple MPP opens under 2 seconds')}</label>
                <Label>{t('marketing_automation.v09.sunset.minCampaigns', 'Minimum campaigns received')}</Label>
                <Select value={String(sunset.policy.minCampaigns)} onValueChange={(value) => void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sunset', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ minCampaigns: Number(value) }) })).then(() => load())}>
                  <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3">3</SelectItem>
                    <SelectItem value="6">6</SelectItem>
                    <SelectItem value="10">10</SelectItem>
                  </SelectContent>
                </Select>
                <Label>{t('marketing_automation.v09.sunset.excludeBuyers', 'Exclude buyers from the last N days')}</Label>
                <Select value={String(sunset.policy.excludeRecentBuyersDays)} onValueChange={(value) => void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sunset', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ excludeRecentBuyersDays: Number(value) }) })).then(() => load())}>
                  <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">{t('marketing_automation.v09.sunset.excludeBuyersOff', 'Do not exclude recent buyers')}</SelectItem>
                    <SelectItem value="90">90</SelectItem>
                    <SelectItem value="180">180</SelectItem>
                    <SelectItem value="365">365</SelectItem>
                  </SelectContent>
                </Select>
                <label className="flex items-center justify-between text-sm">{t('marketing_automation.v09.sunset.excludeVip', 'Exclude VIP contacts')}<Switch checked={sunset.policy.excludeVip} onCheckedChange={(excludeVip) => void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sunset', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ excludeVip }) })).then(() => load())}/></label>
                <label className="flex items-center justify-between text-sm">{t('marketing_automation.v09.sunset.excludeDeal', 'Exclude contacts with an open deal')}<Switch checked={sunset.policy.excludeOpenDeal} onCheckedChange={(excludeOpenDeal) => void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sunset', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ excludeOpenDeal }) })).then(() => load())}/></label>
                <Label>{t('marketing_automation.v09.sunset.winback', 'Win-back journey')}</Label>
                <Select value={sunset.policy.winbackCampaignId ?? ''} onValueChange={(winbackCampaignId) => void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sunset', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ winbackCampaignId }) })).then(() => load())}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {sunset.campaigns.map((campaign) => <SelectItem key={campaign.id} value={campaign.id}>{campaign.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Label>{t('marketing_automation.v09.sunset.winbackDays', 'Days to wait after win-back')}</Label>
                <Select value={String(sunset.policy.winbackDays)} onValueChange={(value) => void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sunset', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ winbackDays: Number(value) }) })).then(() => load())}>
                  <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">7</SelectItem>
                    <SelectItem value="14">14</SelectItem>
                    <SelectItem value="30">30</SelectItem>
                  </SelectContent>
                </Select>
                <Label>{t('marketing_automation.v09.sunset.afterWinback', 'After the win-back window')}</Label>
                <Select value={sunset.policy.afterWinback} onValueChange={(afterWinback) => void runMutation(() => apiCallOrThrow('/api/marketing_automation/deliverability/sunset', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ afterWinback }) })).then(() => load())}>
                  <SelectTrigger className="w-72"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="suppress">{t('marketing_automation.v09.sunset.suppress', 'Suppress the contact')}</SelectItem>
                    <SelectItem value="keep">{t('marketing_automation.v09.sunset.keep', 'Keep the contact mailable')}</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex flex-wrap items-center gap-2">
                  <Button type="button" variant="outline" onClick={() => void apiCall<typeof sunset>('/api/marketing_automation/deliverability/sunset').then((result) => {
                if (result.ok && result.result) {
                    setSunset(result.result);
                    setSunsetPreview(result.result.preview);
                }
            })}>{t('marketing_automation.v09.sunset.dryRun', 'Preview dry-run')}</Button>
                  <p className="text-sm">{t('marketing_automation.v09.sunset.preview', 'This policy would cover')} {(sunsetPreview ?? sunset.preview).matched} / {(sunsetPreview ?? sunset.preview).base}</p>
                </div>
              </div>) : <Spinner />}
          </TabsContent>
          <TabsContent value="overview">
        <div className="mb-6 grid gap-3 md:grid-cols-4">
          <Kpi label={t('marketing_automation.deliverability.bounceRate', 'Bounce rate')} value={pct(data.bounceRate)}/>
          <Kpi label={t('marketing_automation.deliverability.complaintRate', 'Spam complaint rate')} value={pct(data.complaintRate)} badge={data.complaintLevel}/>
          <Kpi label={t('marketing_automation.deliverability.suppressions', 'Active suppressions')} value={String(data.activeSuppressions)}/>
          <Kpi label={t('marketing_automation.deliverability.delivered', 'Delivered 30d')} value={String(data.delivered30d)}/>
        </div>
        {data.complaintLevel !== 'ok' ? (<Alert status={data.complaintLevel === 'critical' ? 'error' : 'warning'}>
            <AlertDescription>{t('marketing_automation.deliverability.complaintWarn', 'Gmail and Yahoo warn at 0.1% and treat 0.3% as critical.')}</AlertDescription>
          </Alert>) : null}
        <h2 className="mt-6 text-base font-semibold">{t('marketing_automation.deliverability.suppressionList', 'Suppressions')}</h2>
        {data.suppressions.length === 0 ? <EmptyState title={t('marketing_automation.deliverability.noSuppressions', 'No suppressions.')}/> : (<table className="mt-2 w-full text-sm">
            <thead><tr><th className="text-left">{t('marketing_automation.forms.field.email', 'Email')}</th><th>{t('marketing_automation.deliverability.reason', 'Reason')}</th><th>{t('marketing_automation.deliverability.source', 'Source')}</th><th>{t('marketing_automation.deliverability.date', 'Date')}</th><th /></tr></thead>
            <tbody>
              {data.suppressions.map((row) => (<tr key={row.id}>
                  <td>{row.email}</td><td>{row.reason}</td><td>{row.source}</td><td>{new Date(row.createdAt).toLocaleString()}</td>
                  <td><Button size="sm" variant="outline" onClick={() => {
                    void confirm({ text: t('marketing_automation.deliverability.liftConfirm', 'Lift this suppression?') }).then((ok) => {
                        if (!ok)
                            return;
                        void runMutation(() => apiCallOrThrow(`/api/marketing_automation/deliverability?id=${row.id}`, { method: 'DELETE' })).then(() => load());
                    });
                }}>{t('marketing_automation.deliverability.lift', 'Lift suppression')}</Button></td>
                </tr>))}
            </tbody>
          </table>)}
        <h2 className="mt-6 text-base font-semibold">{t('marketing_automation.deliverability.events', 'Recent ESP events')}</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {data.events.map((event) => <li key={event.id}>{event.provider} · {event.kind} · {new Date(event.createdAt).toLocaleString()}</li>)}
        </ul>
        <h2 className="mt-6 text-base font-semibold">{t('marketing_automation.deliverability.webhooks', 'Webhook endpoints')}</h2>
        <ul className="mt-2 space-y-1 text-sm">
          {Object.entries(data.webhooks).map(([provider, path]) => (<li key={provider} className="flex items-center gap-2">
              <span>{provider}: {path}</span>
              <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(path); }}>{t('marketing_automation.deliverability.copy', 'Copy')}</Button>
            </li>))}
        </ul>
        <div className="mt-6 grid gap-3 md:grid-cols-2">
          <Alert status="information"><AlertDescription>{t('marketing_automation.deliverability.recBounce', 'Keep hard bounces under 2% by confirming new signups.')}</AlertDescription></Alert>
          <Alert status="information"><AlertDescription>{t('marketing_automation.deliverability.recComplaint', 'Honor complaints immediately and never re-mail suppressed addresses.')}</AlertDescription></Alert>
        </div>
          </TabsContent>
        </Tabs>
        {ConfirmDialogElement}
      </PageBody>
    </Page>);
}
function Kpi({ label, value, badge }: {
    label: string;
    value: string;
    badge?: string;
}) {
    return (<div className="rounded-lg border p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold">{value}</p>
      {badge && badge !== 'ok' ? <StatusBadge variant={badge === 'critical' ? 'error' : 'warning'}>{badge}</StatusBadge> : null}
    </div>);
}
