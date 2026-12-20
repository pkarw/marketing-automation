'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Input } from "@open-mercato/ui/primitives/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@open-mercato/ui/primitives/accordion";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
type EventItem = {
    id: string;
    group: string;
    description: string;
    presets: Array<{
        id: string;
        label: string;
        payload: Record<string, unknown>;
    }>;
};
function formatWhen(value: string | null | undefined): string {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export default function DevelopersPage() {
    const t = useT();
    const runMutation = useMarketingMutation('developers');
    const [tab, setTab] = React.useState('playground');
    const [group, setGroup] = React.useState('all');
    const [q, setQ] = React.useState('');
    const [catalog, setCatalog] = React.useState<{
        items: EventItem[];
        history: Array<{
            at: string;
            eventId: string;
            status: number;
            durationMs: number;
        }>;
    } | null>(null);
    const [openapi, setOpenapi] = React.useState<{
        paths?: Record<string, unknown>;
    } | null>(null);
    const [selected, setSelected] = React.useState('campaign.sent');
    const [preset, setPreset] = React.useState('vip_email');
    const [url, setUrl] = React.useState('https://example.com/hooks/marketing');
    const [maskPii, setMaskPii] = React.useState(true);
    const [result, setResult] = React.useState<{
        status?: number;
        durationMs?: number;
        verified?: boolean;
        headers?: Record<string, string>;
        payload?: unknown;
    } | null>(null);
    React.useEffect(() => {
        void apiCall<NonNullable<typeof catalog>>('/api/marketing_automation/developers/webhooks').then((res) => { if (res.ok && res.result)
            setCatalog(res.result); });
        void apiCall<NonNullable<typeof openapi>>('/api/marketing_automation/developers/openapi').then((res) => { if (res.ok && res.result)
            setOpenapi(res.result); });
    }, []);
    if (!catalog)
        return <Page><PageBody><MarketingSubNav items={SETTINGS_TABS}/><Skeleton className="h-40 w-full"/></PageBody></Page>;
    const events = catalog.items.filter((item) => (group === 'all' || item.group === group) && item.id.includes(q));
    const current = catalog.items.find((item) => item.id === selected) ?? catalog.items[0];
    return (<Page>
      <PageBody>
        <MarketingSubNav items={SETTINGS_TABS}/>
        <div className="mb-4" data-tour="marketing-developers-header">
          <h1 className="text-lg font-semibold">{t('marketing_automation.developers.title', 'Extensions and API (SDK v1.0)')}</h1>
          <Alert className="mt-2"><AlertDescription>{t('marketing_automation.developers.stable', 'API v1.0.0 Stable · SemVer guarantee')}</AlertDescription></Alert>
        </div>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="plugins">{t('marketing_automation.developers.tab.plugins', 'Installed plugins')}</TabsTrigger>
            <TabsTrigger value="playground">{t('marketing_automation.developers.tab.playground', 'Webhook catalog and playground')}</TabsTrigger>
            <TabsTrigger value="openapi">{t('marketing_automation.developers.tab.openapi', 'OpenAPI 3.1 and SDK v1.0')}</TabsTrigger>
          </TabsList>
          <TabsContent value="plugins">
            <EmptyState title={t('marketing_automation.developers.pluginsTitle', 'Built-in SDK adapters')} description={t('marketing_automation.developers.pluginsBody', 'WhatsApp, Web Push and Rich In-App ship as SDK v1.0.0 adapters. Open SDK extensions for the full plugin list.')}/>
            <Button className="mt-3" variant="outline" asChild><a href="/backend/marketing/extensions">{t('marketing_automation.v10.extensions.nav', 'SDK extensions')}</a></Button>
          </TabsContent>
          <TabsContent value="playground">
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              <div className="space-y-3">
                <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder={t('marketing_automation.developers.search', 'Search events')}/>
                <SegmentedControl value={group} onValueChange={setGroup}>
                  <SegmentedControlItem value="all">{t('marketing_automation.playbooks.filter.all', 'All')}</SegmentedControlItem>
                  <SegmentedControlItem value="campaigns">{t('marketing_automation.developers.group.campaigns', 'Campaigns')}</SegmentedControlItem>
                  <SegmentedControlItem value="consents">{t('marketing_automation.developers.group.consents', 'Consents')}</SegmentedControlItem>
                  <SegmentedControlItem value="journeys">{t('marketing_automation.developers.group.journeys', 'Journeys')}</SegmentedControlItem>
                  <SegmentedControlItem value="omnichannel">{t('marketing_automation.developers.group.omnichannel', 'Omnichannel')}</SegmentedControlItem>
                  <SegmentedControlItem value="sla">{t('marketing_automation.developers.group.sla', 'SLA')}</SegmentedControlItem>
                </SegmentedControl>
                {events.map((item) => (<button key={item.id} type="button" className="flex w-full items-center justify-between rounded-md border p-2 text-left text-sm" onClick={() => { setSelected(item.id); setPreset(item.presets[0]?.id ?? ''); }}>
                    <span>{item.id}</span>
                    <Badge className="max-w-full whitespace-normal">{t('marketing_automation.developers.stableBadge', 'v1.0.0 Stable')}</Badge>
                  </button>))}
              </div>
              <div className="space-y-3 rounded-lg border p-4">
                <div className="font-medium">{current?.id}</div>
                <p className="text-sm text-muted-foreground">{current ? t(`marketing_automation.developers.event.${current.id}.description`, current.description) : null}</p>
                <Select value={preset} onValueChange={setPreset}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(current?.presets ?? []).map((item) => <SelectItem key={item.id} value={item.id}>{t(`marketing_automation.developers.preset.${current.id}.${item.id}`, item.label)}</SelectItem>)}
                  </SelectContent>
                </Select>
                <label className="flex items-center justify-between text-sm">{t('marketing_automation.developers.maskPii', 'Apply 0 PII masking')}<Switch checked={maskPii} onCheckedChange={setMaskPii}/></label>
                <Input value={url} onChange={(event) => setUrl(event.target.value)}/>
                <pre className="overflow-auto rounded-md bg-muted p-3 text-xs">{JSON.stringify(current?.presets.find((item) => item.id === preset)?.payload ?? {}, null, 2)}</pre>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => void apiCall<NonNullable<typeof result>>('/api/marketing_automation/developers/webhooks/dry-run', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ eventId: selected, presetId: preset }) }).then((res) => { if (res.ok)
        setResult(res.result ?? null); })}>{t('marketing_automation.developers.dryRun', 'Local HMAC preview')}</Button>
                  <Button onClick={() => void runMutation(() => apiCallOrThrow<NonNullable<typeof result>>('/api/marketing_automation/developers/webhooks/test', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ eventId: selected, presetId: preset, url }) })).then((res) => setResult(res.result ?? null))}>{t('marketing_automation.developers.sendTest', 'Send test webhook')}</Button>
                </div>
                {result ? (<div className="text-sm">
                    <Badge className="max-w-full whitespace-normal">{t('marketing_automation.developers.http', 'HTTP')} {result.status ?? '—'} · {result.durationMs ?? 0} ms</Badge>
                    <p className="mt-1 text-xs text-muted-foreground">{result.headers?.['X-OM-Marketing-Signature'] ?? ''}</p>
                  </div>) : null}
              </div>
            </div>
            <div className="mt-4 overflow-x-auto">
              {(catalog.history ?? []).length === 0 ? <EmptyState title={t('marketing_automation.developers.historyEmpty', 'No playground tests yet')} description={t('marketing_automation.developers.historyEmptyBody', 'Send a dry-run or a signed test to see the last ten results.')}/> : (catalog.history ?? []).map((row) => (<div key={`${row.at}-${row.eventId}`} className="text-sm">{formatWhen(row.at)} · {row.eventId} · {row.status} · {row.durationMs} ms</div>))}
            </div>
          </TabsContent>
          <TabsContent value="openapi">
            <Accordion type="single" collapsible>
              {Object.keys(openapi?.paths ?? {}).map((path) => (<AccordionItem key={path} value={path}>
                  <AccordionTrigger>{path}</AccordionTrigger>
                  <AccordionContent>
                    <Badge className="max-w-full whitespace-normal">{t('marketing_automation.developers.stableBadge', 'v1.0.0 Stable')}</Badge>
                    <p className="mt-2 text-sm text-muted-foreground">{t('marketing_automation.developers.openapiHint', 'Parameters and responses come from the frozen OpenAPI 3.1 contract.')}</p>
                  </AccordionContent>
                </AccordionItem>))}
            </Accordion>
            <p className="mt-4 text-sm">{t('marketing_automation.developers.noDeprecations', 'No deprecated endpoints in the v1.0.x series.')}</p>
          </TabsContent>
        </Tabs>
      </PageBody>
    </Page>);
}
