"use client";
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { SectionHeader } from "@open-mercato/ui/backend/SectionHeader";
import { KpiCard, LineChart } from "@open-mercato/ui/backend/charts";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { ErrorMessage } from "@open-mercato/ui/backend/detail";
import { Button } from "@open-mercato/ui/primitives/button";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Slider } from "@open-mercato/ui/primitives/slider";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { Progress } from "@open-mercato/ui/primitives/progress";
import { DateRangePicker } from "@open-mercato/ui/primitives/date-range-picker";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, } from "@open-mercato/ui/primitives/dialog";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, OVERVIEW_TABS } from "../../../components/MarketingSubNav.js";
import { BrandSwitcher, readBrandContext } from "../../../components/BrandSwitcher.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
type Holdout = {
    id: string;
    name: string;
    scope: string;
    holdoutPercent: number;
    status: string;
    startsAt: string | null;
    endsAt: string | null;
};
type Lift = {
    treatedN: number;
    holdoutN: number;
    treatedPerContact: number;
    holdoutPerContact: number;
    treatedRevenue: number;
    holdoutRevenue: number;
    test: {
        lift: number;
        liftPercent: number | null;
        pValue: number | null;
        ciLow: number | null;
        ciHigh: number | null;
        significant: boolean;
        method: string;
    };
    series: Array<{
        day: string;
        treated: number;
        holdout: number;
    }>;
    unassigned: {
        guestOrders: number;
        guestShare: number;
        unassignedChannelOrders: number;
        unassignedChannelShare: number;
    };
    collecting: boolean;
    currency?: string;
};
export default function ExperimentsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('holdouts');
    const [holdouts, setHoldouts] = React.useState<Holdout[]>([]);
    const [lift, setLift] = React.useState<Lift | null>(null);
    const [dealLift, setDealLift] = React.useState<Lift | null>(null);
    const [stream, setStream] = React.useState<'orders' | 'deals'>('orders');
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState(false);
    const [creating, setCreating] = React.useState(false);
    const [name, setName] = React.useState('');
    const [percent, setPercent] = React.useState(10);
    const [scope, setScope] = React.useState<'global' | 'campaign'>('global');
    const [campaignId, setCampaignId] = React.useState('');
    const [campaigns, setCampaigns] = React.useState<Array<{
        id: string;
        name: string;
    }>>([]);
    const [range, setRange] = React.useState<{
        start: Date;
        end: Date;
    } | null>(null);
    const load = React.useCallback(async () => {
        setLoading(true);
        setError(false);
        const list = await apiCall<{
            holdouts: Holdout[];
        }>('/api/marketing_automation/holdouts');
        if (!list.ok) {
            setError(true);
            setLoading(false);
            return;
        }
        const rows = list.result?.holdouts ?? [];
        setHoldouts(rows);
        const campaignList = await apiCall<{
            items?: Array<{
                id: string;
                name: string;
            }>;
        }>('/api/marketing_automation/campaigns?pageSize=100');
        setCampaigns((campaignList.result?.items ?? []).map((row) => ({ id: String(row.id), name: String(row.name) })));
        const active = rows.find((row) => row.status === 'active') ?? rows[0];
        if (active) {
            const channel = readBrandContext();
            const qs = channel ? `?salesChannelId=${encodeURIComponent(channel)}` : '';
            const [orders, deals] = await Promise.all([
                apiCall<Lift>(`/api/marketing_automation/holdouts/${active.id}/lift${qs}${qs ? '&' : '?'}stream=orders`),
                apiCall<Lift>(`/api/marketing_automation/holdouts/${active.id}/lift${qs}${qs ? '&' : '?'}stream=deals`),
            ]);
            setLift(orders.result ?? null);
            setDealLift(deals.result ?? null);
        }
        else {
            setLift(null);
            setDealLift(null);
        }
        setLoading(false);
    }, []);
    React.useEffect(() => { void load(); }, [load]);
    const create = async (activate: boolean) => {
        await runMutation(() => apiCall('/api/marketing_automation/holdouts', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
                name: name || t('marketing_automation.experiments.defaultName', 'Global incremental test'),
                scope,
                holdoutPercent: percent,
                campaignId: scope === 'campaign' ? campaignId || null : null,
                startsAt: range?.start.toISOString() ?? null,
                endsAt: range?.end.toISOString() ?? null,
                activate,
            }),
        }));
        setCreating(false);
        void load();
    };
    const active = holdouts.find((row) => row.status === 'active');
    const shown = stream === 'deals' ? dealLift : lift;
    const columns: ColumnDef<Holdout>[] = [
        { accessorKey: 'name', header: t('marketing_automation.experiments.col.name', 'Experiment') },
        { accessorKey: 'scope', header: t('marketing_automation.experiments.col.scope', 'Scope') },
        { accessorKey: 'holdoutPercent', header: t('marketing_automation.experiments.col.holdout', 'Holdout') },
        { accessorKey: 'status', header: t('marketing_automation.experiments.col.status', 'Status') },
    ];
    return (<Page>
      <PageBody>
        <TooltipProvider>
          <BrandSwitcher onChange={() => { void load(); }}/>
          <MarketingSubNav items={OVERVIEW_TABS}/>
          <SectionHeader title={t('marketing_automation.experiments.title', 'Experiments and holdout')} action={<Button onClick={() => setCreating(true)}>{t('marketing_automation.experiments.holdout.create', 'New holdout experiment')}</Button>}/>
          {loading ? <Skeleton className="h-40 w-full"/> : null}
          {error ? <ErrorMessage label={t('marketing_automation.experiments.error', 'Could not load experiments.')}/> : null}
          {!loading && !error && holdouts.length === 0 ? (<EmptyState title={t('marketing_automation.experiments.empty', 'No holdout experiments yet')} description={t('marketing_automation.experiments.emptyHint', 'Measure how much net revenue marketing adds beyond organic sales.')} actions={<Button onClick={() => { setName(t('marketing_automation.experiments.defaultName', 'Global incremental test')); setCreating(true); }}>{t('marketing_automation.experiments.startRecommended', 'Start recommended global holdout (10% for 30 days)')}</Button>}/>) : null}
          {active ? (<div className="mb-4 rounded-lg border border-border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{active.name}</span>
                <StatusBadge variant="success">{t('marketing_automation.experiments.active', 'Active')}</StatusBadge>
                <span className="text-sm text-muted-foreground">{active.holdoutPercent}%</span>
              </div>
            </div>) : null}
          {shown ? (<>
              <div className="mb-4 grid gap-3 md:grid-cols-3">
                <KpiCard title={t('marketing_automation.experiments.lift.b2c', 'Net lift (B2C orders)')} value={lift?.test.liftPercent ?? 0} formatValue={(value) => `${value.toFixed(1)}%`}/>
                <KpiCard title={t('marketing_automation.experiments.lift.b2b', 'Net lift (B2B deals)')} value={dealLift?.test.liftPercent ?? 0} formatValue={(value) => `${value.toFixed(1)}%`}/>
                <KpiCard title={t('marketing_automation.experiments.lift.significance', 'Statistical reliability')} value={shown.test.pValue} formatValue={(value) => shown.test.significant
                ? t('marketing_automation.experiments.lift.significant', 'Statistically significant (95%)')
                : shown.collecting
                    ? t('marketing_automation.experiments.lift.collecting', 'Collecting data')
                    : `${t('marketing_automation.experiments.lift.none', 'No significant difference')} (p=${value.toFixed(3)})`}/>
              </div>
              {shown.collecting ? <Progress value={40}/> : null}
              <div className="mb-3">
                <SegmentedControl value={stream} onValueChange={(value) => setStream(value as 'orders' | 'deals')}>
                  <SegmentedControlItem value="orders">{t('marketing_automation.experiments.stream.orders', 'B2C orders')}</SegmentedControlItem>
                  <SegmentedControlItem value="deals">{t('marketing_automation.experiments.stream.deals', 'B2B won deals')}</SegmentedControlItem>
                </SegmentedControl>
              </div>
              <p className="mb-2 text-sm text-muted-foreground">
                {t('marketing_automation.experiments.axisPerThousand', 'Revenue per 1,000 contacts')}
                {shown.currency ? ` (${shown.currency})` : ''}
              </p>
              <LineChart data={shown.series} index="day" categories={['treated', 'holdout']} valueFormatter={(value) => `${value.toFixed(2)} ${shown.currency ?? ''}`.trim()} categoryLabels={{
                treated: t('marketing_automation.experiments.treated', 'Treated'),
                holdout: t('marketing_automation.experiments.holdout', 'Holdout'),
            }}/>
              <Alert className="mt-4">
                <AlertDescription>
                  {t('marketing_automation.experiments.unassigned_bucket.title', 'Default / Unassigned')}
                  {': '}
                  {t('marketing_automation.experiments.guestShare', 'Guest checkout orders excluded from lift')}: {shown.unassigned.guestOrders}
                  {' · '}
                  {t('marketing_automation.experiments.channelShare', 'Orders without a sales channel')}: {shown.unassigned.unassignedChannelOrders}
                </AlertDescription>
              </Alert>
            </>) : null}
          {holdouts.length > 0 ? <DataTable columns={columns} data={holdouts}/> : null}
          <Dialog open={creating} onOpenChange={setCreating}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t('marketing_automation.experiments.holdout.create', 'New holdout experiment')}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3">
                <Label htmlFor="holdout-name">{t('marketing_automation.experiments.holdout.name', 'Experiment name')}</Label>
                <Input id="holdout-name" value={name} onChange={(event) => setName(event.target.value)}/>
                <SegmentedControl value={scope} onValueChange={(value) => setScope(value as 'global' | 'campaign')}>
                  <SegmentedControlItem value="global">{t('marketing_automation.experiments.scope.global', 'Global')}</SegmentedControlItem>
                  <SegmentedControlItem value="campaign">{t('marketing_automation.experiments.scope.campaign', 'Campaign')}</SegmentedControlItem>
                </SegmentedControl>
                {scope === 'campaign' ? (<div>
                    <Label>{t('marketing_automation.experiments.campaignPicker', 'Campaign')}</Label>
                    <Select value={campaignId} onValueChange={setCampaignId}>
                      <SelectTrigger><SelectValue placeholder={t('marketing_automation.experiments.campaignPicker', 'Campaign')}/></SelectTrigger>
                      <SelectContent>
                        {campaigns.map((campaign) => <SelectItem key={campaign.id} value={campaign.id}>{campaign.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>) : null}
                <Label>{t('marketing_automation.experiments.holdout.percent', 'Control group size')}</Label>
                <Slider min={5} max={20} step={1} value={[percent]} onValueChange={(value) => setPercent(value[0] ?? 10)}/>
                <div className="flex gap-2">
                  {[5, 10, 15, 20].map((preset) => (<Button key={preset} size="sm" variant={percent === preset ? 'default' : 'outline'} onClick={() => setPercent(preset)}>{preset}%</Button>))}
                </div>
                <DateRangePicker value={range} onChange={(next) => setRange(next)}/>
                <Alert>
                  <AlertDescription>{t('marketing_automation.experiments.transactional_never_held_out', 'Transactional, DOI, order confirmation and service messages are never held out.')}</AlertDescription>
                </Alert>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <p className="text-sm text-muted-foreground">{t('marketing_automation.experiments.deterministic', 'Assignment stays fixed for the life of the test.')}</p>
                  </TooltipTrigger>
                  <TooltipContent>{t('marketing_automation.experiments.deterministic', 'Assignment stays fixed for the life of the test.')}</TooltipContent>
                </Tooltip>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setCreating(false)}>{t('marketing_automation.common.cancel', 'Cancel')}</Button>
                <Button onClick={() => { void create(true); }}>{t('marketing_automation.experiments.activate', 'Activate')}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TooltipProvider>
      </PageBody>
    </Page>);
}
