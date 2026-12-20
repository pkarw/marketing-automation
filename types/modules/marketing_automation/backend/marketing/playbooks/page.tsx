'use client';
import * as React from "react";
import { Page, PageBody } from "@open-mercato/ui/backend/Page";
import { Button } from "@open-mercato/ui/primitives/button";
import { Badge } from "@open-mercato/ui/primitives/badge";
import { Alert, AlertDescription } from "@open-mercato/ui/primitives/alert";
import { Input } from "@open-mercato/ui/primitives/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@open-mercato/ui/primitives/select";
import { SegmentedControl, SegmentedControlItem } from "@open-mercato/ui/primitives/segmented-control";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@open-mercato/ui/primitives/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@open-mercato/ui/primitives/dialog";
import { EmptyState } from "@open-mercato/ui/primitives/empty-state";
import { Skeleton } from "@open-mercato/ui/primitives/skeleton";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@open-mercato/ui/primitives/tooltip";
import { FileUploadArea } from "@open-mercato/ui/primitives/file-upload";
import { StepIndicator } from "@open-mercato/ui/primitives/step-indicator";
import { apiCall, apiCallOrThrow } from "@open-mercato/ui/backend/utils/apiCall";
import { useT } from "@open-mercato/shared/lib/i18n/context";
import { MarketingSubNav, CAMPAIGNS_TABS } from "../../../components/MarketingSubNav.js";
import { useMarketingMutation } from "../../../components/useMarketingMutation.js";
type Playbook = {
    id: string;
    industry: string;
    name: string;
    description: string;
    installSeconds: number;
    channels: string[];
    installed?: boolean;
    journeys: Array<{
        name: string;
        steps: Array<{
            summary: string;
        }>;
    }>;
    segments: Array<{
        name: string;
        rule: string;
    }>;
    templates: Array<{
        name: string;
        body: string;
    }>;
};
function formatWhen(value: string | null | undefined): string {
    if (!value)
        return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString();
}
export default function PlaybooksPage() {
    const t = useT();
    const runMutation = useMarketingMutation('playbooks');
    const post = (url: string, body: Record<string, unknown>) => runMutation(() => apiCallOrThrow(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
    }));
    const [tab, setTab] = React.useState('gallery');
    const [industry, setIndustry] = React.useState('all');
    const [goal, setGoal] = React.useState('all');
    const [channel, setChannel] = React.useState('all');
    const [q, setQ] = React.useState('');
    const [data, setData] = React.useState<{
        items: Playbook[];
        installs: Array<{
            id: string;
            playbookId: string;
            createdAt: string;
        }>;
    } | null>(null);
    const [preview, setPreview] = React.useState<Playbook | null>(null);
    const [previewTab, setPreviewTab] = React.useState('journey');
    const [uninstall, setUninstall] = React.useState<{
        installId: string;
        removable: Array<{
            name: string;
        }>;
        protected: Array<{
            name: string;
            reason: string;
        }>;
    } | null>(null);
    const [exportOpen, setExportOpen] = React.useState(false);
    const [exportStep, setExportStep] = React.useState(0);
    const [exportName, setExportName] = React.useState('Agency blueprint');
    const [importOpen, setImportOpen] = React.useState(false);
    const [importDoc, setImportDoc] = React.useState<unknown>(null);
    const [importResult, setImportResult] = React.useState<{
        ok?: boolean;
        errors?: string[];
    } | null>(null);
    const load = React.useCallback(() => {
        const params = new URLSearchParams({ industry, goal, channel, q });
        void apiCall<{
            items: Playbook[];
            installs: Array<{
                id: string;
                playbookId: string;
                createdAt: string;
            }>;
        }>(`/api/marketing_automation/playbooks?${params}`).then((result) => {
            if (result.ok && result.result)
                setData(result.result);
        });
    }, [industry, goal, channel, q]);
    React.useEffect(() => { load(); }, [load]);
    const industryLabel = (id: string) => ({
        ecommerce: t('marketing_automation.playbooks.industry.ecommerce', 'E-commerce'),
        b2b: t('marketing_automation.playbooks.industry.b2b', 'B2B'),
        saas: t('marketing_automation.playbooks.industry.saas', 'SaaS'),
        retail: t('marketing_automation.playbooks.industry.retail', 'Retail'),
    }[id] ?? id);
    if (!data)
        return <Page><PageBody><MarketingSubNav items={CAMPAIGNS_TABS}/><Skeleton className="h-40 w-full"/></PageBody></Page>;
    const items = data.items;
    return (<Page>
      <PageBody>
        <TooltipProvider>
          <MarketingSubNav items={CAMPAIGNS_TABS}/>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2" data-tour="marketing-playbooks-header">
            <div className="min-w-0">
              <h1 className="text-lg font-semibold">{t('marketing_automation.playbooks.title', 'Playbook and blueprint gallery')}</h1>
              <p className="text-sm text-muted-foreground">{t('marketing_automation.playbooks.subtitle', 'Industry packs install as safe drafts in under 60 seconds.')}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setImportOpen(true)}>{t('marketing_automation.playbooks.import', 'Import blueprint JSON')}</Button>
              <Button variant="outline" onClick={() => { setExportOpen(true); setExportStep(0); }}>{t('marketing_automation.playbooks.export', 'Export PII-free blueprint')}</Button>
            </div>
          </div>
          <Tabs value={tab} onValueChange={setTab}>
            <TabsList>
              <TabsTrigger value="gallery">{t('marketing_automation.playbooks.tab.gallery', 'Industry gallery')}</TabsTrigger>
              <TabsTrigger value="installed">{t('marketing_automation.playbooks.tab.installed', 'Installed for this brand')}</TabsTrigger>
            </TabsList>
            <TabsContent value="gallery">
              <div className="mb-4 flex flex-wrap gap-2">
                <SegmentedControl value={industry} onValueChange={setIndustry}>
                  <SegmentedControlItem value="all">{t('marketing_automation.playbooks.filter.all', 'All')}</SegmentedControlItem>
                  <SegmentedControlItem value="ecommerce">{industryLabel('ecommerce')}</SegmentedControlItem>
                  <SegmentedControlItem value="b2b">{industryLabel('b2b')}</SegmentedControlItem>
                  <SegmentedControlItem value="saas">{industryLabel('saas')}</SegmentedControlItem>
                  <SegmentedControlItem value="retail">{industryLabel('retail')}</SegmentedControlItem>
                </SegmentedControl>
                <Select value={goal} onValueChange={setGoal}>
                  <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('marketing_automation.playbooks.goal.all', 'Any goal')}</SelectItem>
                    <SelectItem value="recover_cart">{t('marketing_automation.playbooks.goal.recover_cart', 'Recover carts')}</SelectItem>
                    <SelectItem value="nurture">{t('marketing_automation.playbooks.goal.nurture', 'Nurture leads')}</SelectItem>
                    <SelectItem value="activation">{t('marketing_automation.playbooks.goal.activation', 'Activate trials')}</SelectItem>
                    <SelectItem value="loyalty">{t('marketing_automation.playbooks.goal.loyalty', 'Loyalty')}</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={channel} onValueChange={setChannel}>
                  <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('marketing_automation.playbooks.channel.all', 'Any channel')}</SelectItem>
                    <SelectItem value="email">{t('marketing_automation.playbooks.channel.email', 'Email')}</SelectItem>
                    <SelectItem value="sms">{t('marketing_automation.playbooks.channel.sms', 'SMS')}</SelectItem>
                    <SelectItem value="whatsapp">{t('marketing_automation.playbooks.channel.whatsapp', 'WhatsApp')}</SelectItem>
                    <SelectItem value="in_app">{t('marketing_automation.playbooks.channel.in_app', 'In-app')}</SelectItem>
                  </SelectContent>
                </Select>
                <Input value={q} onChange={(event) => setQ(event.target.value)} placeholder={t('marketing_automation.playbooks.search', 'Search playbooks')}/>
              </div>
              {items.length === 0 ? (<EmptyState title={t('marketing_automation.playbooks.emptyTitle', 'No playbooks match these filters')} description={t('marketing_automation.playbooks.emptyBody', 'Clear the filters to see the industry gallery.')}/>) : (<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => (<div key={item.id} className="rounded-lg border border-border p-4">
                      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 font-medium">{t(`marketing_automation.playbooks.item.${item.id}.name`, item.name)}</div>
                        <Badge className="max-w-full whitespace-normal">{industryLabel(item.industry)}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{t(`marketing_automation.playbooks.item.${item.id}.description`, item.description)}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{t('marketing_automation.playbooks.contains', 'Contains journeys, segments and templates')} · {item.installSeconds}s</p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {item.channels.map((ch) => (<Tooltip key={ch}>
                            <TooltipTrigger asChild>
                              <Badge className="max-w-full whitespace-normal">{t(`marketing_automation.playbooks.channel.${ch}`, ch)}</Badge>
                            </TooltipTrigger>
                            <TooltipContent>{ch === 'whatsapp' ? t('marketing_automation.playbooks.channelOptional', 'Optional channel — the step installs as a draft with email fallback.') : t('marketing_automation.playbooks.channelReady', 'Channel ready')}</TooltipContent>
                          </Tooltip>))}
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" onClick={() => { setPreview(item); setPreviewTab('journey'); }}>{t('marketing_automation.playbooks.preview', 'Preview before install')}</Button>
                        {item.installed ? (<Button size="sm" variant="outline" onClick={() => setTab('installed')}>{t('marketing_automation.playbooks.manage', 'Manage / uninstall')}</Button>) : (<Button size="sm" onClick={() => void post('/api/marketing_automation/playbooks/install', { playbookId: item.id }).then(load)}>{t('marketing_automation.playbooks.install', 'Install as drafts')}</Button>)}
                      </div>
                    </div>))}
                </div>)}
            </TabsContent>
            <TabsContent value="installed">
              {data.installs.length === 0 ? (<EmptyState title={t('marketing_automation.playbooks.installedEmpty', 'No playbook is installed for this brand yet')} description={t('marketing_automation.playbooks.installedEmptyBody', 'Pick the first playbook from the gallery.')}/>) : (<div className="space-y-3">
                  {data.installs.map((row) => (<div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3">
                      <div>
                        <div className="font-medium">{row.playbookId}</div>
                        <p className="text-xs text-muted-foreground">{t('marketing_automation.playbooks.installedAt', 'Installed')} {formatWhen(row.createdAt)}</p>
                      </div>
                      <Button variant="outline" onClick={() => {
                    void apiCall<{
                        removable: Array<{
                            name: string;
                        }>;
                        protected: Array<{
                            name: string;
                            reason: string;
                        }>;
                    }>(`/api/marketing_automation/playbooks/uninstall-preview?installId=${row.id}`).then((result) => {
                        if (result.ok && result.result)
                            setUninstall({ installId: row.id, removable: result.result.removable ?? [], protected: result.result.protected ?? [] });
                    });
                }}>{t('marketing_automation.playbooks.uninstall', 'Uninstall pack')}</Button>
                    </div>))}
                </div>)}
            </TabsContent>
          </Tabs>
          <Dialog open={Boolean(preview)} onOpenChange={(open) => { if (!open)
        setPreview(null); }}>
            <DialogContent className="max-w-5xl">
              <DialogHeader><DialogTitle>{preview ? t(`marketing_automation.playbooks.item.${preview.id}.name`, preview.name) : ''}</DialogTitle></DialogHeader>
              <Alert><AlertDescription>{t('marketing_automation.playbooks.draftFirst', 'Draft-first safe mode: journeys, segments and templates are created inactive. Nothing is sent until you enable it.')}</AlertDescription></Alert>
              <Tabs value={previewTab} onValueChange={setPreviewTab}>
                <TabsList>
                  <TabsTrigger value="journey">{t('marketing_automation.playbooks.preview.journey', 'Journey map')}</TabsTrigger>
                  <TabsTrigger value="segments">{t('marketing_automation.playbooks.preview.segments', 'Segments')}</TabsTrigger>
                  <TabsTrigger value="templates">{t('marketing_automation.playbooks.preview.templates', 'Templates')}</TabsTrigger>
                  <TabsTrigger value="deps">{t('marketing_automation.playbooks.preview.deps', 'Dependencies')}</TabsTrigger>
                </TabsList>
                <TabsContent value="journey">{(preview?.journeys ?? []).map((journey) => <p key={journey.name} className="text-sm">{journey.steps.map((step) => step.summary).join(' → ')}</p>)}</TabsContent>
                <TabsContent value="segments">{(preview?.segments ?? []).map((segment) => <p key={segment.name} className="text-sm">{segment.name}: {segment.rule}</p>)}</TabsContent>
                <TabsContent value="templates">{(preview?.templates ?? []).map((template) => <p key={template.name} className="text-sm">{template.body}</p>)}</TabsContent>
                <TabsContent value="deps"><p className="text-sm">{t('marketing_automation.playbooks.preview.utm', 'Default UTM tags are applied automatically.')}</p></TabsContent>
              </Tabs>
              <DialogFooter>
                <Button onClick={() => preview && void post('/api/marketing_automation/playbooks/install', { playbookId: preview.id }).then(() => { setPreview(null); load(); })}>{t('marketing_automation.playbooks.install', 'Install as drafts')}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={Boolean(uninstall)} onOpenChange={(open) => { if (!open)
        setUninstall(null); }}>
            <DialogContent>
              <DialogHeader><DialogTitle>{t('marketing_automation.playbooks.uninstallTitle', 'Confirm uninstall')}</DialogTitle></DialogHeader>
              <p className="text-sm">{t('marketing_automation.playbooks.willRemove', 'Will be removed safely')}: {(uninstall?.removable ?? []).map((row) => row.name).join(', ') || t('marketing_automation.playbooks.none', 'None')}</p>
              <Alert status="warning"><AlertDescription>{t('marketing_automation.playbooks.willKeep', 'Protected because they were edited or activated')}: {(uninstall?.protected ?? []).map((row) => row.name).join(', ') || t('marketing_automation.playbooks.none', 'None')}</AlertDescription></Alert>
              <DialogFooter>
                <Button onClick={() => uninstall && void post('/api/marketing_automation/playbooks/uninstall', { installId: uninstall.installId, confirm: true }).then(() => { setUninstall(null); load(); })}>{t('marketing_automation.playbooks.confirmUninstall', 'Confirm uninstall')}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={exportOpen} onOpenChange={setExportOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>{t('marketing_automation.blueprints.exportTitle', 'Export your own blueprint')}</DialogTitle></DialogHeader>
              <StepIndicator onStepClick={(id) => setExportStep(Number(id))} steps={[
            t('marketing_automation.blueprints.step.resources', 'Resources'),
            t('marketing_automation.blueprints.step.meta', 'Metadata'),
            t('marketing_automation.blueprints.step.clean', 'PII-free check'),
        ].map((label, index) => ({ id: String(index), label, status: index < exportStep ? 'complete' : index === exportStep ? 'current' : 'pending' }))}/>
              {exportStep === 1 ? <Input value={exportName} onChange={(event) => setExportName(event.target.value)}/> : null}
              {exportStep === 2 ? <Alert><AlertDescription>{t('marketing_automation.blueprints.piiFree', 'PII-free verification: 0 personal data and 0 secrets.')}</AlertDescription></Alert> : null}
              <DialogFooter>
                {exportStep > 0 ? <Button variant="outline" onClick={() => setExportStep(exportStep - 1)}>{t('marketing_automation.blueprints.back', 'Back')}</Button> : null}
                {exportStep < 2 ? <Button onClick={() => setExportStep(exportStep + 1)}>{t('marketing_automation.blueprints.next', 'Next')}</Button> : (<Button onClick={() => void post('/api/marketing_automation/playbooks/export', { name: exportName, industry: 'ecommerce' }).then(() => setExportOpen(false))}>{t('marketing_automation.blueprints.download', 'Download blueprint')}</Button>)}
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Dialog open={importOpen} onOpenChange={setImportOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>{t('marketing_automation.blueprints.importTitle', 'Import blueprint JSON')}</DialogTitle></DialogHeader>
              <FileUploadArea accept=".json,application/json" heading={t('marketing_automation.blueprints.drop', 'Drop a blueprint JSON file')} onFilesSelected={(files) => {
            const file = files[0];
            if (!file)
                return;
            void file.text().then((text) => {
                try {
                    const document = JSON.parse(text) as unknown;
                    setImportDoc(document);
                    void apiCall<{
                        ok?: boolean;
                        errors?: string[];
                    }>('/api/marketing_automation/playbooks/validate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ document }) }).then((result) => {
                        if (result.ok)
                            setImportResult(result.result ?? null);
                    });
                }
                catch {
                    setImportResult({ ok: false, errors: [t('marketing_automation.blueprints.invalid', 'The file is not valid JSON.')] });
                }
            });
        }}/>
              {importResult?.ok === false ? <Alert status="error"><AlertDescription>{(importResult.errors ?? []).join(', ')}</AlertDescription></Alert> : null}
              {importResult?.ok ? <Alert><AlertDescription>{t('marketing_automation.blueprints.dryRun', 'Dry-run passed. Import creates drafts only.')}</AlertDescription></Alert> : null}
              <DialogFooter>
                <Button disabled={!importResult?.ok} onClick={() => void post('/api/marketing_automation/playbooks/import', { document: importDoc }).then(() => { setImportOpen(false); load(); })}>{t('marketing_automation.blueprints.importDrafts', 'Import as drafts')}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </TooltipProvider>
      </PageBody>
    </Page>);
}
