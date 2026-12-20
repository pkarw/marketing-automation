'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Input } from "@open-mercato/ui/primitives/input";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
type ChannelRow = {
    channel: string;
    state: string;
    rate: number;
    limit: number;
    errors: number;
    headroom: number;
};
export default function SlaPage() {
    const t = useT();
    const runMutation = useMarketingMutation('sla');
    const [tab, setTab] = React.useState('sla');
    const [period, setPeriod] = React.useState('1h');
    const [channel, setChannel] = React.useState('all');
    const [data, setData] = React.useState<{
        queueMode: string;
        localDegraded: boolean;
        regulator: {
            state: string;
            ratePercent: number;
            lostMessages: number;
        };
        kpis: {
            p50: number;
            p95: number;
            p99: number;
            lostMessages: number;
        };
        channels: ChannelRow[];
    } | null>(null);
    const [benchmark, setBenchmark] = React.useState<{
        result: {
            segment100kMs: number;
            segment1mMs: number;
            broadcastPerSec: number;
            lostMessages: number;
        };
        cli: string;
    } | null>(null);
    const [upgrade, setUpgrade] = React.useState<{
        items: Array<{
            id: string;
            href: string;
            status: string;
            cli: string | null;
        }>;
    } | null>(null);
    const [overrideOpen, setOverrideOpen] = React.useState(false);
    const [reason, setReason] = React.useState('');
    const [rate, setRate] = React.useState('45');
    const load = React.useCallback(() => {
        void apiCall<NonNullable<typeof data>>('/api/marketing_automation/sla').then((result) => { if (result.ok && result.result)
            setData(result.result); });
        void apiCall<NonNullable<typeof benchmark>>('/api/marketing_automation/sla/benchmark').then((result) => { if (result.ok && result.result)
            setBenchmark(result.result); });
        void apiCall<NonNullable<typeof upgrade>>('/api/marketing_automation/sla/upgrade').then((result) => { if (result.ok && result.result)
            setUpgrade(result.result); });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const stateLabel = (state: string) => ({
        nominal: t('marketing_automation.aimd.nominal', 'Nominal'),
        throttled: t('marketing_automation.aimd.throttled', 'Auto-throttled'),
        recovering: t('marketing_automation.aimd.recovering', 'Recovering'),
    }[state] ?? t('marketing_automation.aimd.nominal', 'Nominal'));
    const columns = React.useMemo<ColumnDef<ChannelRow>[]>(() => [
        { id: 'channel', header: t('marketing_automation.sla.channel', 'Channel'), cell: ({ row }) => t(`marketing_automation.playbooks.channel.${row.original.channel}`, row.original.channel) },
        { id: 'state', header: t('marketing_automation.sla.state', 'AIMD state'), cell: ({ row }) => <Badge className="max-w-full whitespace-normal">{stateLabel(row.original.state)}</Badge> },
        { id: 'rate', header: t('marketing_automation.sla.rate', 'Rate vs limit'), cell: ({ row }) => <span className="tabular-nums">{row.original.rate} / {row.original.limit}</span> },
        { id: 'headroom', header: t('marketing_automation.sla.headroom', 'Headroom'), cell: ({ row }) => <span className="tabular-nums">{row.original.headroom}%</span> },
    ], [t]);
    if (!data)
        return <Page><PageBody><MarketingSubNav items={SETTINGS_TABS}/><Skeleton className="h-40 w-full"/></PageBody></Page>;
    return (<Page>
      <PageBody>
        <MarketingSubNav items={SETTINGS_TABS}/>
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2" data-tour="marketing-sla-header">
          <div>
            <h1 className="text-lg font-semibold">{t('marketing_automation.sla.title', 'Throughput and latency SLA')}</h1>
            <p className="text-sm text-muted-foreground">{t('marketing_automation.sla.priority', 'Queue priority: transactional, then journeys, then broadcasts.')}</p>
          </div>
          <Button variant="outline" onClick={load}>{t('marketing_automation.operations.refresh', 'Refresh')}</Button>
        </div>
        {data.localDegraded ? (<Alert className="mb-4"><AlertDescription>{t('marketing_automation.sla.localQueue', 'The queue is running in local in-memory mode. p50/p95/p99 still work from process samples; distributed BullMQ depth needs Redis.')}</AlertDescription></Alert>) : null}
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="sla">{t('marketing_automation.sla.tab.sla', 'SLA and AIMD')}</TabsTrigger>
            <TabsTrigger value="upgrade">{t('marketing_automation.sla.tab.upgrade', 'Benchmark and upgrade')}</TabsTrigger>
          </TabsList>
          <TabsContent value="sla">
            <div className="mb-4 flex flex-wrap gap-2">
              <Badge className="max-w-full whitespace-normal">{stateLabel(data.regulator.state)}</Badge>
              <SegmentedControl value={period} onValueChange={setPeriod}>
                <SegmentedControlItem value="1h">1h</SegmentedControlItem>
                <SegmentedControlItem value="6h">6h</SegmentedControlItem>
                <SegmentedControlItem value="24h">24h</SegmentedControlItem>
                <SegmentedControlItem value="7d">7d</SegmentedControlItem>
              </SegmentedControl>
              <Select value={channel} onValueChange={setChannel}>
                <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('marketing_automation.playbooks.channel.all', 'Any channel')}</SelectItem>
                  <SelectItem value="email">{t('marketing_automation.playbooks.channel.email', 'Email')}</SelectItem>
                  <SelectItem value="whatsapp">{t('marketing_automation.playbooks.channel.whatsapp', 'WhatsApp')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="mb-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {[
            [t('marketing_automation.sla.p50', 'Latency p50'), `${data.kpis.p50} ms`],
            [t('marketing_automation.sla.p95', 'Latency p95'), `${data.kpis.p95} ms`],
            [t('marketing_automation.sla.p99', 'Latency p99'), `${data.kpis.p99} ms`],
            [t('marketing_automation.sla.lost', 'Lost messages'), data.kpis.lostMessages],
        ].map(([label, value]) => (<div key={String(label)} className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className="text-2xl font-semibold tabular-nums">{value}</div>
                </div>))}
            </div>
            <div className="overflow-x-auto">
              <DataTable columns={columns} data={data.channels.filter((row) => channel === 'all' || row.channel === channel)}/>
            </div>
            <Button className="mt-3" variant="outline" onClick={() => setOverrideOpen(true)}>{t('marketing_automation.aimd.override', 'Emergency limit')}</Button>
          </TabsContent>
          <TabsContent value="upgrade">
            {!benchmark ? <EmptyState title={t('marketing_automation.sla.benchmarkEmpty', 'No GA benchmark has been recorded yet')} description="node benchmarks/ga-1m/run.mjs"/> : (<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-lg border p-4">
                  <div className="font-medium">{t('marketing_automation.sla.benchmarkTitle', 'GA benchmark 100k–1M')}</div>
                  <p className="text-sm tabular-nums">{t('marketing_automation.sla.segment100k', 'Segment evaluation 100k')}: {benchmark.result.segment100kMs} ms</p>
                  <p className="text-sm tabular-nums">{t('marketing_automation.sla.segment1m', 'Segment evaluation 1M')}: {benchmark.result.segment1mMs} ms</p>
                  <p className="text-sm tabular-nums">{t('marketing_automation.sla.broadcast', 'Streaming broadcast')}: {benchmark.result.broadcastPerSec} msg/s</p>
                  <p className="text-sm">{t('marketing_automation.sla.cli', 'Run on staging')}: {benchmark.cli}</p>
                </div>
                <div className="rounded-lg border p-4">
                  <div className="font-medium">{t('marketing_automation.upgrade.title', 'Upgrade checklist v0.x to v1.0.0')}</div>
                  {(upgrade?.items ?? []).map((item) => (<p key={item.id} className="text-sm">
                      <a className="underline" href={item.href}>{t(`marketing_automation.upgrade.${item.id}`, item.id)}</a>
                      {' · '}
                      {item.status === 'verified' ? t('marketing_automation.upgrade.verified', 'Verified') : t('marketing_automation.upgrade.action', 'Needs action')}
                    </p>))}
                </div>
              </div>)}
          </TabsContent>
        </Tabs>
        <Dialog open={overrideOpen} onOpenChange={setOverrideOpen}>
          <DialogContent>
            <DialogHeader><DialogTitle>{t('marketing_automation.aimd.overrideTitle', 'Set an emergency throughput limit')}</DialogTitle></DialogHeader>
            <Input value={rate} onChange={(event) => setRate(event.target.value)}/>
            <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder={t('marketing_automation.aimd.reason', 'Reason')}/>
            <DialogFooter>
              <Button onClick={() => void runMutation(() => apiCallOrThrow('/api/marketing_automation/sla/override', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ channel: 'whatsapp', ratePercent: Number(rate), reason, confirm: true, expiresInMinutes: 60 }),
        })).then(() => { setOverrideOpen(false); load(); })}>{t('marketing_automation.aimd.confirm', 'Confirm limit')}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageBody>
    </Page>);
}
