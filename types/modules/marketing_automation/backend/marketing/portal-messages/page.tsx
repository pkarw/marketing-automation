'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Input } from "@open-mercato/ui/primitives/input";
import { Label } from "@open-mercato/ui/primitives/label";
import { Textarea } from "@open-mercato/ui/primitives/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Slider } from "@open-mercato/ui/primitives/slider";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { DatePicker } from "@open-mercato/ui/primitives/date-picker";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, CONTENT_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
type Message = {
    id: string;
    title: string;
    body: string;
    format: string;
    slot: string;
    createdAt: string;
};
function formatWhen(value: string | null | undefined): string {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export default function PortalMessagesPage() {
    const t = useT();
    const runMutation = useMarketingMutation('portal-messages');
    const [tab, setTab] = React.useState('editor');
    const [items, setItems] = React.useState<Message[] | null>(null);
    const [format, setFormat] = React.useState<'banner' | 'slide_in' | 'modal'>('banner');
    const [slot, setSlot] = React.useState('portal:dashboard:before');
    const [title, setTitle] = React.useState('');
    const [body, setBody] = React.useState('');
    const [viewport, setViewport] = React.useState('desktop');
    const [freqDay, setFreqDay] = React.useState('1');
    const [hideAfterCta, setHideAfterCta] = React.useState(true);
    const [startsAt, setStartsAt] = React.useState<Date | null>(null);
    const [cooldown, setCooldown] = React.useState(14);
    const [pushHealth, setPushHealth] = React.useState<{
        kpis?: {
            active: number;
            optInRate: number;
            deliverability7d: number;
            pruned410: number;
        };
    } | null>(null);
    const load = React.useCallback(() => {
        void apiCall<{
            items: Message[];
        }>('/api/marketing_automation/portal-messages').then((result) => {
            if (result.ok)
                setItems(result.result?.items ?? []);
        });
        void apiCall<{
            kpis?: {
                active: number;
                optInRate: number;
                deliverability7d: number;
                pruned410: number;
            };
        }>('/api/marketing_automation/channels/web-push').then((result) => {
            if (result.ok)
                setPushHealth(result.result ?? null);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    if (!items)
        return <Page><PageBody><MarketingSubNav items={CONTENT_TABS}/><Skeleton className="h-40 w-full"/></PageBody></Page>;
    return (<Page>
      <PageBody>
        <MarketingSubNav items={CONTENT_TABS}/>
        <div className="mb-4" data-tour="marketing-portal-messages-header">
          <h1 className="text-lg font-semibold">{t('marketing_automation.portalMessages.title', 'In-app messages and Web Push')}</h1>
          <p className="text-sm text-muted-foreground">{t('marketing_automation.portalMessages.subtitle', 'Banners, slide-ins and modals on customer portal slots, plus the Web Push opt-in prompt.')}</p>
        </div>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="editor">{t('marketing_automation.portalMessages.tab.editor', 'In-app editor')}</TabsTrigger>
            <TabsTrigger value="push">{t('marketing_automation.portalMessages.tab.push', 'Web Push prompt')}</TabsTrigger>
          </TabsList>
          <TabsContent value="editor">
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="space-y-3 rounded-lg border p-4">
                <SegmentedControl value={format} onValueChange={(value) => setFormat(value as typeof format)}>
                  <SegmentedControlItem value="banner">{t('marketing_automation.portalMessages.format.banner', 'Top banner')}</SegmentedControlItem>
                  <SegmentedControlItem value="slide_in">{t('marketing_automation.portalMessages.format.slide_in', 'Slide-in')}</SegmentedControlItem>
                  <SegmentedControlItem value="modal">{t('marketing_automation.portalMessages.format.modal', 'Modal')}</SegmentedControlItem>
                </SegmentedControl>
                <Label>{t('marketing_automation.portalMessages.slot', 'Portal slot')}</Label>
                <Select value={slot} onValueChange={setSlot}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="portal:home:before">{t('marketing_automation.portalMessages.slot.home', 'Home page')}</SelectItem>
                    <SelectItem value="portal:dashboard:before">{t('marketing_automation.portalMessages.slot.dashboardBefore', 'Before dashboard')}</SelectItem>
                    <SelectItem value="portal:dashboard:after">{t('marketing_automation.portalMessages.slot.dashboardAfter', 'After dashboard')}</SelectItem>
                    <SelectItem value="portal:dashboard:sections">{t('marketing_automation.portalMessages.slot.sections', 'Dashboard section')}</SelectItem>
                  </SelectContent>
                </Select>
                <Label>{t('marketing_automation.portalMessages.headline', 'Headline')}</Label>
                <Input value={title} onChange={(event) => setTitle(event.target.value)}/>
                <Label>{t('marketing_automation.portalMessages.body', 'Body')}</Label>
                <Textarea value={body} onChange={(event) => setBody(event.target.value)}/>
                <Label>{t('marketing_automation.portalMessages.freqDay', 'Max per day')}</Label>
                <Select value={freqDay} onValueChange={setFreqDay}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">{t('marketing_automation.portalMessages.once', 'Once')}</SelectItem>
                    <SelectItem value="3">{t('marketing_automation.portalMessages.thrice', 'Three times')}</SelectItem>
                  </SelectContent>
                </Select>
                <label className="flex items-center justify-between text-sm">{t('marketing_automation.portalMessages.hideAfterCta', 'Hide after CTA click')}<Switch checked={hideAfterCta} onCheckedChange={setHideAfterCta}/></label>
                <Label>{t('marketing_automation.portalMessages.startsAt', 'Starts')}</Label>
                <DatePicker value={startsAt} onChange={setStartsAt} withTime/>
                <Button onClick={() => void runMutation(() => apiCallOrThrow('/api/marketing_automation/portal-messages/save', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ title: title || t('marketing_automation.portalMessages.sampleTitle', 'A note for you'), body: body || t('marketing_automation.portalMessages.sampleBody', 'Your Brand Kit message is ready.'), format, slot, frequencyDay: Number(freqDay), hideAfterCta, startsAt: startsAt ? startsAt.toISOString() : null }),
        })).then(load)}>{t('marketing_automation.portalMessages.save', 'Save draft message')}</Button>
              </div>
              <div className="rounded-lg border p-4">
                <SegmentedControl value={viewport} onValueChange={setViewport}>
                  <SegmentedControlItem value="desktop">{t('marketing_automation.portalMessages.desktop', 'Desktop')}</SegmentedControlItem>
                  <SegmentedControlItem value="mobile">{t('marketing_automation.portalMessages.mobile', 'Mobile')}</SegmentedControlItem>
                </SegmentedControl>
                <div className={`mt-3 rounded-md border p-4 ${viewport === 'mobile' ? 'max-w-sm' : ''}`}>
                  <Badge className="max-w-full whitespace-normal">{slot}</Badge>
                  <div className="mt-2 font-medium">{title || t('marketing_automation.portalMessages.sampleTitle', 'A note for you')}</div>
                  <p className="text-sm text-muted-foreground">{body || t('marketing_automation.portalMessages.sampleBody', 'Your Brand Kit message is ready.')}</p>
                </div>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              {items.length === 0 ? <EmptyState title={t('marketing_automation.portalMessages.empty', 'No in-app messages yet')} description={t('marketing_automation.portalMessages.emptyBody', 'Create a banner, slide-in or modal for the customer portal.')}/> : items.map((item) => (<div key={item.id} className="rounded-md border p-3 text-sm">
                  <div className="font-medium">{item.title}</div>
                  <p className="text-xs text-muted-foreground">{item.format} · {item.slot} · {formatWhen(item.createdAt)}</p>
                </div>))}
            </div>
          </TabsContent>
          <TabsContent value="push">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {[
            [t('marketing_automation.webPush.kpi.active', 'Active subscriptions'), pushHealth?.kpis?.active ?? 0],
            [t('marketing_automation.webPush.kpi.optIn', 'Opt-in rate'), `${pushHealth?.kpis?.optInRate ?? 0}%`],
            [t('marketing_automation.webPush.kpi.delivery', 'Push delivery 7d'), `${pushHealth?.kpis?.deliverability7d ?? 0}%`],
            [t('marketing_automation.webPush.kpi.pruned', '410 Gone pruned 30d'), pushHealth?.kpis?.pruned410 ?? 0],
        ].map(([label, value]) => (<div key={String(label)} className="rounded-lg border p-3">
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className="text-2xl font-semibold tabular-nums">{value}</div>
                </div>))}
            </div>
            <div className="mt-4 max-w-xl space-y-3 rounded-lg border p-4">
              <Label>{t('marketing_automation.webPush.cooldown', 'Cooldown after dismiss')}</Label>
              <Slider value={[cooldown]} min={7} max={90} onValueChange={(value) => setCooldown(value[0] ?? 14)}/>
              <p className="text-sm text-muted-foreground">{cooldown} {t('marketing_automation.webPush.days', 'days')}</p>
            </div>
          </TabsContent>
        </Tabs>
      </PageBody>
    </Page>);
}
