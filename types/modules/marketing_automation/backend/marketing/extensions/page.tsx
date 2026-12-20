'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { StatusBadge } from "@open-mercato/ui/primitives/status-badge";
import { Tabs, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Switch } from "@open-mercato/ui/primitives/switch";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { Drawer, DrawerBody, DrawerContent, DrawerHeader, DrawerTitle } from "@open-mercato/ui/primitives/drawer";
import { apiCall } from "@open-mercato/ui/backend/utils/apiCall";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import { flash } from "@open-mercato/ui/backend/FlashMessages";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
type Item = {
    id: string;
    kind: 'step' | 'block' | 'channel' | 'segment';
    label: string;
    version: string;
    packageName: string;
    status: string;
    errors: string[];
    usage: {
        campaigns: string[];
        templates: string[];
    };
    sanitizer?: boolean;
    rateLimitPerSec?: number;
    sqlNarrowing?: boolean;
};
const SAMPLE = `import { registerMarketingStep } from '@piotrkarwatka/marketing-automation/sdk'

registerMarketingStep({
  type: 'custom:booking:postcard',
  labelKey: 'booking.step.postcard',
  paramsSchema,
  uiFields: [],
  async execute() { return { status: 'done' } },
})`;
export default function ExtensionsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('extensions');
    const [data, setData] = React.useState<{
        counts: Record<string, number>;
        items: Item[];
    } | null>(null);
    const [filter, setFilter] = React.useState('all');
    const [usage, setUsage] = React.useState<Item | null>(null);
    const [health, setHealth] = React.useState<string | null>(null);
    const load = React.useCallback(() => {
        void apiCall<{
            counts: Record<string, number>;
            items: Item[];
        }>('/api/marketing_automation/extensions').then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    if (!data)
        return <Page><PageBody><MarketingSubNav items={SETTINGS_TABS}/><Skeleton className="h-32 w-full"/></PageBody></Page>;
    const items = data.items.filter((item) => filter === 'all' || item.kind === filter);
    return (<Page>
      <PageBody>
        <MarketingSubNav items={SETTINGS_TABS}/>
        <div className="mb-4 flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold">{t('marketing_automation.developers.title', 'Extensions and API (SDK v1.0)')}</h1>
          <Button variant="outline" asChild><a href="/backend/marketing/developers">{t('marketing_automation.developers.tab.playground', 'Webhook catalog and playground')}</a></Button>
          <Button variant="outline" asChild><a href="https://github.com/pkarw/marketing-automation">{t('marketing_automation.v10.extensions.docs', 'SDK documentation')}</a></Button>
        </div>
        <div className="mb-4 grid gap-3 md:grid-cols-4">
          {[
            ['steps', t('marketing_automation.v10.extensions.steps', 'Journey steps')],
            ['blocks', t('marketing_automation.v10.extensions.blocks', 'Email Studio blocks')],
            ['channels', t('marketing_automation.v10.extensions.channels', 'Sending channels')],
            ['segments', t('marketing_automation.v10.extensions.segments', 'Segment sources')],
        ].map(([key, label]) => (<div key={key} className="rounded-lg border border-border p-3">
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="text-2xl font-semibold">{data.counts[key] ?? 0}</div>
            </div>))}
        </div>
        <Tabs value={filter} onValueChange={setFilter}>
          <TabsList>
            <TabsTrigger value="all">{t('marketing_automation.v10.extensions.all', 'All')}</TabsTrigger>
            <TabsTrigger value="step">{t('marketing_automation.v10.extensions.steps', 'Journey steps')}</TabsTrigger>
            <TabsTrigger value="block">{t('marketing_automation.v10.extensions.blocks', 'Email Studio blocks')}</TabsTrigger>
            <TabsTrigger value="channel">{t('marketing_automation.v10.extensions.channels', 'Sending channels')}</TabsTrigger>
            <TabsTrigger value="segment">{t('marketing_automation.v10.extensions.segments', 'Segment sources')}</TabsTrigger>
          </TabsList>
        </Tabs>
        {items.length === 0 ? (<div className="mt-4 space-y-3">
            <EmptyState title={t('marketing_automation.v10.extensions.emptyTitle', 'Extend Marketing Automation with your own steps, blocks and channels')} description={t('marketing_automation.v10.extensions.emptyBody', 'Register plugins from any Open Mercato module with the public SDK. Extensions load safely when the application starts.')}/>
            <pre className="overflow-auto rounded-md bg-muted p-3 text-xs">{SAMPLE}</pre>
            <Button variant="outline" onClick={() => { void navigator.clipboard.writeText(SAMPLE); flash(t('marketing_automation.v10.copied', 'Copied to clipboard'), 'success'); }}>
              {t('marketing_automation.v10.extensions.copySample', 'Copy example')}
            </Button>
          </div>) : (<div className="mt-4 space-y-3">
            {items.map((item) => (<div key={item.id} className="min-w-0 rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-medium">{item.label}</div>
                    <div className="text-xs text-muted-foreground">{item.packageName} · {item.version}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge>{kindLabel(t, item.kind)}</Badge>
                    <StatusBadge variant={item.status === 'active' ? 'success' : item.status === 'invalid' ? 'error' : 'warning'}>{statusLabel(t, item.status)}</StatusBadge>
                    <Switch checked={item.status !== 'disabled'} onCheckedChange={(enabled) => {
                    void runMutation(() => apiCall('/api/marketing_automation/extensions', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ extensionId: item.id, enabled }) })).then(load);
                }}/>
                  </div>
                </div>
                {item.sanitizer ? <p className="mt-2 text-sm">{t('marketing_automation.v10.extensions.sanitizer', 'HTML sanitizer active')}</p> : null}
                {item.rateLimitPerSec ? <p className="text-sm">{t('marketing_automation.v10.extensions.rate', 'Declared rate limit')}: {item.rateLimitPerSec}/s</p> : null}
                {item.kind === 'segment' ? <p className="text-sm">{item.sqlNarrowing ? t('marketing_automation.v10.extensions.sqlYes', 'SQL candidate narrowing supported') : t('marketing_automation.v10.extensions.sqlNo', 'Evaluated in memory')}</p> : null}
                {item.errors.length > 0 ? <p className="text-sm text-destructive">{item.errors.join(' · ')}</p> : null}
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => setUsage(item)}>
                    {t('marketing_automation.v10.extensions.usedIn', 'Used in')} {item.usage.campaigns.length} · {item.usage.templates.length}
                  </Button>
                  {item.kind === 'channel' ? (<Button size="sm" variant="outline" onClick={() => {
                        void runMutation(() => apiCall<{
                            ok?: boolean;
                            durationMs?: number;
                        }>('/api/marketing_automation/extensions/health', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ extensionId: item.id }) })).then((result) => {
                            setHealth(`${result.result?.ok ? t('marketing_automation.v10.healthOk', 'Healthy') : t('marketing_automation.v10.healthFail', 'Check failed')} · ${result.result?.durationMs ?? 0} ms`);
                        });
                    }}>{t('marketing_automation.v10.extensions.health', 'Run health check')}</Button>) : null}
                </div>
              </div>))}
          </div>)}
        {health ? <p className="mt-3 text-sm">{health}</p> : null}
        <Drawer open={Boolean(usage)} onOpenChange={(open) => { if (!open)
        setUsage(null); }}>
          <DrawerContent>
            <DrawerHeader><DrawerTitle>{t('marketing_automation.v10.extensions.usageTitle', 'Where this extension is used')}</DrawerTitle></DrawerHeader>
            <DrawerBody>
              {(usage?.usage.campaigns ?? []).map((name) => <div key={name}>{name}</div>)}
              {(usage?.usage.templates ?? []).map((name) => <div key={name}>{name}</div>)}
              {(usage?.usage.campaigns.length ?? 0) + (usage?.usage.templates.length ?? 0) === 0 ? <EmptyState title={t('marketing_automation.v10.extensions.unused', 'Not used in any campaign or template yet.')}/> : null}
            </DrawerBody>
          </DrawerContent>
        </Drawer>
      </PageBody>
    </Page>);
}
function kindLabel(t: (key: string, fallback: string) => string, kind: Item['kind']): string {
    if (kind === 'step')
        return t('marketing_automation.v10.extensions.kind.step', 'Journey step');
    if (kind === 'block')
        return t('marketing_automation.v10.extensions.kind.block', 'Email block');
    if (kind === 'channel')
        return t('marketing_automation.v10.extensions.kind.channel', 'Sending channel');
    return t('marketing_automation.v10.extensions.kind.segment', 'Segment source');
}
function statusLabel(t: (key: string, fallback: string) => string, status: string): string {
    if (status === 'active')
        return t('marketing_automation.v10.extensions.active', 'Active');
    if (status === 'invalid')
        return t('marketing_automation.v10.extensions.invalid', 'Schema validation error');
    if (status === 'disabled')
        return t('marketing_automation.v10.extensions.disabled', 'Disabled');
    return t('marketing_automation.v10.extensions.missing', 'Missing extension');
}
