'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { Drawer, DrawerBody, DrawerContent, DrawerHeader, DrawerTitle } from "@open-mercato/ui/primitives/drawer";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@open-mercato/ui/primitives/accordion";
import { DataTable } from "@open-mercato/ui/backend/DataTable";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, SETTINGS_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
import type { LegacyColumnDef as ColumnDef } from "@tanstack/react-table/legacy";
type DlqItem = {
    id: string;
    jobType: string | null;
    campaignId: string | null;
    provider: string | null;
    error: string;
    errorCodeNormalized: string | null;
    attempts: number;
    envelopeStatus: string;
    envelopeExpiresAt: string | null;
};
export default function OperationsPage() {
    const t = useT();
    const runMutation = useMarketingMutation('operations');
    const [tab, setTab] = React.useState('dlq');
    const [dlq, setDlq] = React.useState<{
        items: DlqItem[];
        kpis: {
            pending: number;
            expiredEnvelopes: number;
            replayable: number;
            errors24h: number;
        };
        queueMode: string;
    } | null>(null);
    const [idem, setIdem] = React.useState<{
        stats: {
            blocked24h: number;
            blocked7d: number;
            retained: number;
        };
        items: Array<{
            id: string;
            key: string;
            lastBlockReason: string | null;
            blockedCount: number;
        }>;
    } | null>(null);
    const [hooks, setHooks] = React.useState<{
        items: Array<{
            id: string;
            provider: string;
            hmacStatus: string;
            eventType: string | null;
            httpStatus: number;
            rawErrorCode: string | null;
        }>;
    } | null>(null);
    const [errorCode, setErrorCode] = React.useState('all');
    const [selected, setSelected] = React.useState<string[]>([]);
    const [replayOpen, setReplayOpen] = React.useState(false);
    const [rate, setRate] = React.useState('20');
    const [explain, setExplain] = React.useState<{
        key: string;
        lastBlockReason: string | null;
    } | null>(null);
    const [hookDetail, setHookDetail] = React.useState<{
        id: string;
        hmacStatus: string;
        rawErrorCode: string | null;
    } | null>(null);
    const load = React.useCallback(() => {
        void apiCall<NonNullable<typeof dlq>>('/api/marketing_automation/operations/dlq').then((result) => { if (result.ok && result.result)
            setDlq(result.result); });
        void apiCall<NonNullable<typeof idem>>('/api/marketing_automation/operations/idempotency').then((result) => { if (result.ok && result.result)
            setIdem(result.result); });
        void apiCall<NonNullable<typeof hooks>>('/api/marketing_automation/operations/webhooks').then((result) => { if (result.ok && result.result)
            setHooks(result.result); });
    }, []);
    React.useEffect(() => { load(); }, [load]);
    const items = (dlq?.items ?? []).filter((item) => errorCode === 'all' || item.errorCodeNormalized === errorCode);
    const columns = React.useMemo<ColumnDef<DlqItem>[]>(() => [
        { id: 'job', header: t('marketing_automation.operations.dlq.job', 'Job'), cell: ({ row }) => `${row.original.jobType ?? 'send'} · ${row.original.provider ?? '—'}` },
        { id: 'error', header: t('marketing_automation.operations.dlq.error', 'Error'), cell: ({ row }) => <Badge>{row.original.errorCodeNormalized ?? 'unknown'}</Badge> },
        { accessorKey: 'attempts', header: t('marketing_automation.operations.dlq.attempts', 'Attempts') },
        {
            id: 'envelope',
            header: t('marketing_automation.operations.dlq.envelope', 'Replay envelope'),
            cell: ({ row }) => (<Tooltip>
          <TooltipTrigger asChild><Badge>{row.original.envelopeStatus}</Badge></TooltipTrigger>
          <TooltipContent>{row.original.envelopeStatus === 'expired' || row.original.envelopeStatus === 'erased'
                    ? t('marketing_automation.operations.dlq.envelopeExpired', 'The encrypted replay envelope expired after 14 days.')
                    : t('marketing_automation.operations.dlq.envelopeActive', 'Encrypted envelope is available for replay.')}</TooltipContent>
        </Tooltip>),
        },
        {
            id: 'replay',
            header: t('marketing_automation.operations.dlq.actions', 'Actions'),
            cell: ({ row }) => (<Button size="sm" disabled={row.original.envelopeStatus === 'expired' || row.original.envelopeStatus === 'erased'} onClick={() => { setSelected([row.original.id]); setReplayOpen(true); }}>
          {t('marketing_automation.operations.dlq.replay', 'Replay')}
        </Button>),
        },
    ], [t]);
    if (!dlq)
        return <Page><PageBody><MarketingSubNav items={SETTINGS_TABS}/><Skeleton className="h-40 w-full"/></PageBody></Page>;
    return (<Page>
      <PageBody>
        <TooltipProvider>
          <MarketingSubNav items={SETTINGS_TABS}/>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h1 className="text-lg font-semibold">{t('marketing_automation.operations.title', 'Operations and reliability')}</h1>
            <Button variant="outline" onClick={load}>{t('marketing_automation.operations.refresh', 'Refresh')}</Button>
          </div>
          {dlq.queueMode === 'local' ? (<Alert className="mb-4"><AlertDescription>{t('marketing_automation.operations.localQueue', 'The queue is running in local in-process mode. Broker introspection is unavailable, but DLQ rows and replay still work.')}</AlertDescription></Alert>) : null}
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="dlq">{t('marketing_automation.operations.tab.dlq', 'DLQ and replay')}</TabsTrigger>
              <TabsTrigger value="idempotency">{t('marketing_automation.operations.tab.idempotency', 'Idempotency')}</TabsTrigger>
              <TabsTrigger value="webhooks">{t('marketing_automation.operations.tab.webhooks', 'ESP webhooks')}</TabsTrigger>
              <TabsTrigger value="sla">{t('marketing_automation.sla.tab.sla', 'SLA and AIMD')}</TabsTrigger>
            </TabsList>
            <TabsContent value="dlq" className="space-y-3">
              <div className="grid gap-3 md:grid-cols-4">
                <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.operations.dlq.pending', 'Pending DLQ')}</div><div className="text-2xl font-semibold">{dlq.kpis.pending}</div></div>
                <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.operations.dlq.errors24h', 'Send errors 24h')}</div><div className="text-2xl font-semibold">{dlq.kpis.errors24h}</div></div>
                <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.operations.dlq.replayable', 'Ready to replay')}</div><div className="text-2xl font-semibold">{dlq.kpis.replayable}</div></div>
                <div className="rounded-lg border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.operations.dlq.expired', 'Expired envelopes')}</div><div className="text-2xl font-semibold">{dlq.kpis.expiredEnvelopes}</div></div>
              </div>
              <Select value={errorCode} onValueChange={setErrorCode}>
                <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('marketing_automation.operations.dlq.allCodes', 'All error codes')}</SelectItem>
                  <SelectItem value="429">429</SelectItem>
                  <SelectItem value="401">401</SelectItem>
                  <SelectItem value="503">503</SelectItem>
                  <SelectItem value="422">422</SelectItem>
                </SelectContent>
              </Select>
              {items.length === 0 ? <EmptyState title={t('marketing_automation.operations.dlq.empty', 'No failed jobs — every queue is clean.')}/> : <DataTable columns={columns} data={items}/>}
            </TabsContent>
            <TabsContent value="idempotency" className="space-y-3">
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-lg border p-3"><div className="text-xs">{t('marketing_automation.operations.idempotency.blocked24h', 'Blocked duplicates 24h')}</div><div className="text-2xl font-semibold">{idem?.stats.blocked24h ?? 0}</div></div>
                <div className="rounded-lg border p-3"><div className="text-xs">{t('marketing_automation.operations.idempotency.blocked7d', 'Blocked duplicates 7d')}</div><div className="text-2xl font-semibold">{idem?.stats.blocked7d ?? 0}</div></div>
                <div className="rounded-lg border p-3"><div className="text-xs">{t('marketing_automation.operations.idempotency.retained', 'Retained keys')}</div><div className="text-2xl font-semibold">{idem?.stats.retained ?? 0}</div></div>
              </div>
              {(idem?.items ?? []).map((item) => (<div key={item.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
                  <span>{item.lastBlockReason ?? 'duplicate'} · {item.blockedCount}</span>
                  <Button size="sm" variant="outline" onClick={() => setExplain(item)}>{t('marketing_automation.operations.idempotency.explain', 'Explain')}</Button>
                </div>))}
            </TabsContent>
            <TabsContent value="webhooks">
              {(hooks?.items ?? []).length === 0 ? <EmptyState title={t('marketing_automation.operations.webhooks.empty', 'No ESP webhooks recorded yet.')}/> : (<div className="space-y-2">
                  {(hooks?.items ?? []).map((item) => (<button key={item.id} type="button" className="flex w-full items-center justify-between rounded-md border p-3 text-left text-sm" onClick={() => setHookDetail(item)}>
                      <span>{item.provider} · {item.eventType ?? '—'}</span>
                      <Badge>{item.hmacStatus}</Badge>
                    </button>))}
                </div>)}
            </TabsContent>
            <TabsContent value="sla">
              <Alert><AlertDescription>{t('marketing_automation.sla.operationsHint', 'Open the SLA console for p50/p95/p99, queue depth and AIMD auto-backpressure.')}</AlertDescription></Alert>
              <Button className="mt-3" asChild><a href="/backend/marketing/sla">{t('marketing_automation.sla.nav', 'SLA console')}</a></Button>
            </TabsContent>
          </Tabs>
          <Dialog open={replayOpen} onOpenChange={setReplayOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>{t('marketing_automation.operations.dlq.replayTitle', 'Replay selected jobs')}</DialogTitle></DialogHeader>
              <p className="text-sm">{t('marketing_automation.operations.dlq.replayHelp', 'Each job receives a replay key tied to the original step. Recipients who already received the message are skipped.')}</p>
              <Select value={rate} onValueChange={setRate}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">{t('marketing_automation.operations.dlq.rateCareful', 'Careful after 429 (5/s)')}</SelectItem>
                  <SelectItem value="20">{t('marketing_automation.operations.dlq.rateStandard', 'Standard (20/s)')}</SelectItem>
                  <SelectItem value="50">{t('marketing_automation.operations.dlq.rateMax', 'Maximum (50/s)')}</SelectItem>
                </SelectContent>
              </Select>
              <DialogFooter>
                <Button variant="outline" onClick={() => setReplayOpen(false)}>{t('marketing_automation.action.cancel', 'Cancel')}</Button>
                <Button onClick={() => {
            void runMutation(() => apiCallOrThrow('/api/marketing_automation/operations/dlq/replay', {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ ids: selected, ratePerSecond: Number(rate) }),
            })).then(() => { setReplayOpen(false); load(); });
        }}>{t('marketing_automation.operations.dlq.replay', 'Replay')}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Drawer open={Boolean(explain)} onOpenChange={(open) => { if (!open)
        setExplain(null); }}>
            <DrawerContent>
              <DrawerHeader><DrawerTitle>{t('marketing_automation.operations.idempotency.why', 'Why was this duplicate skipped?')}</DrawerTitle></DrawerHeader>
              <DrawerBody>
                <p className="text-sm">{t('marketing_automation.operations.idempotency.whyBody', 'The original send or event was already claimed, so a retry was blocked to protect the recipient from a second message.')}</p>
                <Accordion type="single" collapsible>
                  <AccordionItem value="tech">
                    <AccordionTrigger>{t('marketing_automation.operations.idempotency.tech', 'Technical details')}</AccordionTrigger>
                    <AccordionContent>{explain?.key}</AccordionContent>
                  </AccordionItem>
                </Accordion>
              </DrawerBody>
            </DrawerContent>
          </Drawer>
          <Drawer open={Boolean(hookDetail)} onOpenChange={(open) => { if (!open)
        setHookDetail(null); }}>
            <DrawerContent>
              <DrawerHeader><DrawerTitle>{t('marketing_automation.operations.webhooks.detail', 'Webhook details')}</DrawerTitle></DrawerHeader>
              <DrawerBody className="space-y-2">
                <p>{t('marketing_automation.operations.webhooks.hmac', 'HMAC status')}: {hookDetail?.hmacStatus}</p>
                <p>{t('marketing_automation.operations.webhooks.raw', 'Raw error code')}: {hookDetail?.rawErrorCode ?? '—'}</p>
                {hookDetail ? (<Button onClick={() => {
                void runMutation(() => apiCallOrThrow(`/api/marketing_automation/operations/webhooks/${hookDetail.id}/reverify`, { method: 'POST' })).then(() => { setHookDetail(null); load(); });
            }}>{t('marketing_automation.operations.webhooks.reverify', 'Re-verify')}</Button>) : null}
              </DrawerBody>
            </DrawerContent>
          </Drawer>
        </TooltipProvider>
      </PageBody>
    </Page>);
}
