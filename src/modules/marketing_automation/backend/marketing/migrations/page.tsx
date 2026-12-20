'use client'

import * as React from 'react'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { Button } from '@open-mercato/ui/primitives/button'
import { Badge } from '@open-mercato/ui/primitives/badge'
import { Alert, AlertDescription } from '@open-mercato/ui/primitives/alert'
import { Switch } from '@open-mercato/ui/primitives/switch'
import { Input } from '@open-mercato/ui/primitives/input'
import { Label } from '@open-mercato/ui/primitives/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@open-mercato/ui/primitives/select'
import { SegmentedControl, SegmentedControlItem } from '@open-mercato/ui/primitives/segmented-control'
import { Radio, RadioGroup } from '@open-mercato/ui/primitives/radio'
import { StepIndicator } from '@open-mercato/ui/primitives/step-indicator'
import { FileUploadArea } from '@open-mercato/ui/primitives/file-upload'
import { Progress } from '@open-mercato/ui/primitives/progress'
import { EmptyState } from '@open-mercato/ui/primitives/empty-state'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@open-mercato/ui/primitives/dialog'
import { Textarea } from '@open-mercato/ui/primitives/textarea'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@open-mercato/ui/primitives/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@open-mercato/ui/primitives/tooltip'
import { apiCall, apiCallOrThrow } from '@open-mercato/ui/backend/utils/apiCall'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { MarketingSubNav, AUDIENCE_TABS } from '../../../components/MarketingSubNav'
import { useMarketingMutation } from '../../../components/useMarketingMutation'

const PROVIDERS = ['klaviyo', 'mailchimp', 'brevo', 'hubspot'] as const
type Provider = (typeof PROVIDERS)[number]

function formatWhen(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

export default function MigrationStudioPage() {
  const t = useT()
  const runMutation = useMarketingMutation('migrations')
  const [view, setView] = React.useState('new')
  const [step, setStep] = React.useState(0)
  const [provider, setProvider] = React.useState<Provider | ''>('')
  const [mode, setMode] = React.useState<'api' | 'upload'>('api')
  const [apiKey, setApiKey] = React.useState('')
  const [files, setFiles] = React.useState<Array<{ name: string; content: string }>>([])
  const [includeContacts, setIncludeContacts] = React.useState(true)
  const [includeLists, setIncludeLists] = React.useState(true)
  const [includeTemplates, setIncludeTemplates] = React.useState(true)
  const [conflictPolicy, setConflictPolicy] = React.useState('merge_empty')
  const [missingConsent, setMissingConsent] = React.useState('unrecorded')
  const [runId, setRunId] = React.useState<string | null>(null)
  const [summary, setSummary] = React.useState<Record<string, number> | null>(null)
  const [history, setHistory] = React.useState<Array<{ id: string; provider: string; status: string; createdAt: string }>>([])
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [rollbackOpen, setRollbackOpen] = React.useState(false)
  const [reason, setReason] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)

  const loadHistory = React.useCallback(() => {
    void apiCall<{ items: typeof history }>('/api/marketing_automation/migrations/runs').then((result) => {
      if (result.ok && result.result?.items) setHistory(result.result.items)
    })
  }, [])
  React.useEffect(() => { loadHistory() }, [loadHistory])

  const steps = [
    t('marketing_automation.migrations.step.source', 'Source'),
    t('marketing_automation.migrations.step.scope', 'Scope and suppressions'),
    t('marketing_automation.migrations.step.dryRun', 'Dry-run and conflicts'),
    t('marketing_automation.migrations.step.import', 'Live import'),
    t('marketing_automation.migrations.step.summary', 'Summary and rollback'),
  ]

  const providerLabel = (id: Provider) => ({
    klaviyo: t('marketing_automation.migrations.provider.klaviyo', 'Klaviyo'),
    mailchimp: t('marketing_automation.migrations.provider.mailchimp', 'Mailchimp'),
    brevo: t('marketing_automation.migrations.provider.brevo', 'Brevo'),
    hubspot: t('marketing_automation.migrations.provider.hubspot', 'HubSpot'),
  }[id])

  return (
    <Page>
      <PageBody>
        <MarketingSubNav items={AUDIENCE_TABS} />
        <TooltipProvider>
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="text-lg font-semibold">{t('marketing_automation.migrations.title', 'Migration Studio')}</h1>
              <p className="text-sm text-muted-foreground">{t('marketing_automation.migrations.subtitle', 'Safe migration from Klaviyo, Mailchimp, Brevo and HubSpot — always suppression-first.')}</p>
            </div>
            <SegmentedControl value={view} onValueChange={setView} aria-label={t('marketing_automation.migrations.title', 'Migration Studio')}>
              <SegmentedControlItem value="new">{t('marketing_automation.migrations.view.new', 'New migration')}</SegmentedControlItem>
              <SegmentedControlItem value="history">{t('marketing_automation.migrations.view.history', 'Migration history')} ({history.length})</SegmentedControlItem>
            </SegmentedControl>
          </div>

          {view === 'history' ? (
            history.length === 0 ? (
              <EmptyState title={t('marketing_automation.migrations.empty', 'No migrations yet')} actions={<Button onClick={() => setView('new')}>{t('marketing_automation.migrations.startFirst', 'Start the first migration')}</Button>} />
            ) : (
              <div className="space-y-2">
                {history.map((row) => (
                  <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm">
                    <div>{providerLabel(row.provider as Provider)} · {formatWhen(row.createdAt)}</div>
                    <Badge>{t(`marketing_automation.migrations.status.${row.status}`, row.status === 'completed' ? 'Completed' : row.status === 'dry_run' ? 'Dry-run' : 'In progress')}</Badge>
                  </div>
                ))}
              </div>
            )
          ) : (
            <>
              <div className="mb-4 overflow-x-auto" data-tour="marketing_automation.migrations.stepper">
                <StepIndicator
                  steps={steps.map((label, index) => ({
                    id: String(index),
                    label,
                    status: index < step ? 'complete' : index === step ? 'current' : 'pending',
                  }))}
                  onStepClick={(id) => {
                    const next = Number(id)
                    if (next <= step) setStep(next)
                  }}
                />
              </div>

              {error ? <Alert status="error" className="mb-3"><AlertDescription>{error}</AlertDescription></Alert> : null}

              {step === 0 ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {PROVIDERS.map((id) => (
                      <button key={id} type="button" onClick={() => setProvider(id)} className={`rounded-lg border p-4 text-left ${provider === id ? 'border-primary' : 'border-border'}`}>
                        <div className="font-medium">{providerLabel(id)}</div>
                        <p className="mt-1 text-xs text-muted-foreground">{t('marketing_automation.migrations.resources', 'Suppressions · Contacts · Lists · Templates')}</p>
                      </button>
                    ))}
                  </div>
                  {provider ? (
                    <>
                      <SegmentedControl value={mode} onValueChange={(value) => setMode(value as 'api' | 'upload')} aria-label={t('marketing_automation.migrations.mode', 'Connection mode')}>
                        <SegmentedControlItem value="api">{t('marketing_automation.migrations.mode.api', 'API connection')}</SegmentedControlItem>
                        <SegmentedControlItem value="upload">{t('marketing_automation.migrations.mode.upload', 'Upload ZIP / CSV / JSON')}</SegmentedControlItem>
                      </SegmentedControl>
                      {mode === 'api' ? (
                        <div className="space-y-2">
                          <Label htmlFor="migration-key">{t('marketing_automation.migrations.apiKey', 'Read-only API key')}</Label>
                          <Input id="migration-key" type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} />
                          <Button variant="outline" onClick={() => {
                            void apiCallOrThrow('/api/marketing_automation/migrations/test-connection', {
                              method: 'POST', headers: { 'content-type': 'application/json' },
                              body: JSON.stringify({ provider, apiKey }),
                            }).then(() => setError(null)).catch(() => setError(t('marketing_automation.migrations.invalidKey', 'The API key was rejected. Check that it is a read-only key.')))
                          }}>{t('marketing_automation.migrations.test', 'Test connection')}</Button>
                          <Alert><AlertDescription>{t('marketing_automation.migrations.vault', 'The key is encrypted in the integrations vault and is never stored in marketing tables.')}</AlertDescription></Alert>
                        </div>
                      ) : (
                        <FileUploadArea
                          accept=".csv,.json,.zip,.html,text/csv,application/json"
                          multiple
                          heading={t('marketing_automation.migrations.drop', 'Drop an export archive')}
                          description={t('marketing_automation.migrations.dropHint', 'The raw archive is deleted after the run, within 24 hours.')}
                          onFilesSelected={(selected) => {
                            void Promise.all(selected.map(async (file) => ({ name: file.name, content: await file.text() }))).then(setFiles)
                          }}
                        />
                      )}
                    </>
                  ) : null}
                </div>
              ) : null}

              {step === 1 ? (
                <div className="space-y-3">
                  <Alert><AlertDescription>{t('marketing_automation.migrations.suppressionBanner', 'Suppression-first guarantee: unsubscribes, hard bounces and spam complaints always import as phase 1.')}</AlertDescription></Alert>
                  <div className="flex items-center justify-between rounded-md border p-3">
                    <div>{t('marketing_automation.migrations.phase.suppression', 'Suppressions, unsubscribes, hard bounces and spam complaints')}</div>
                    <div className="flex items-center gap-2">
                      <Badge>{t('marketing_automation.migrations.phase.suppressionLocked', 'Always first')}</Badge>
                      <Switch checked disabled />
                    </div>
                  </div>
                  <label className="flex items-center justify-between rounded-md border p-3"><span>{t('marketing_automation.migrations.phase.contacts', 'Contacts and consent history')}</span><Switch checked={includeContacts} onCheckedChange={setIncludeContacts} /></label>
                  <label className="flex items-center justify-between rounded-md border p-3"><span>{t('marketing_automation.migrations.phase.lists', 'Static lists and segments')}</span><Switch checked={includeLists} onCheckedChange={setIncludeLists} /></label>
                  <label className="flex items-center justify-between rounded-md border p-3"><span>{t('marketing_automation.migrations.phase.templates', 'Email templates with variable conversion')}</span><Switch checked={includeTemplates} onCheckedChange={setIncludeTemplates} /></label>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.migrations.kpi.suppressions', 'Suppressions')}</div><div className="tabular-nums text-lg">{summary?.suppressions ?? 0}</div></div>
                    <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.migrations.kpi.contacts', 'Contacts and consents')}</div><div className="tabular-nums text-lg">{summary?.contacts ?? 0}</div></div>
                    <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.migrations.kpi.lists', 'Lists and segments')}</div><div className="tabular-nums text-lg">{summary?.lists ?? 0}</div></div>
                    <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">{t('marketing_automation.migrations.kpi.templates', 'Email templates')}</div><div className="tabular-nums text-lg">{summary?.templates ?? 0}</div></div>
                  </div>
                  <Tabs defaultValue="conflicts">
                    <TabsList>
                      <TabsTrigger value="conflicts">{t('marketing_automation.migrations.tab.conflicts', 'Conflicts and consents')}</TabsTrigger>
                      <TabsTrigger value="mapping">{t('marketing_automation.migrations.tab.mapping', 'Field mapping')}</TabsTrigger>
                      <TabsTrigger value="templates">{t('marketing_automation.migrations.tab.templates', 'Template transpiler')}</TabsTrigger>
                    </TabsList>
                    <TabsContent value="conflicts" className="space-y-3">
                      <RadioGroup value={conflictPolicy} onValueChange={setConflictPolicy}>
                        <label className="flex items-center gap-2 text-sm"><Radio value="skip" />{t('marketing_automation.migrations.conflict.skip', 'Skip existing')}</label>
                        <label className="flex items-center gap-2 text-sm"><Radio value="merge_empty" />{t('marketing_automation.migrations.conflict.merge', 'Merge empty fields only')}</label>
                        <label className="flex items-center gap-2 text-sm"><Radio value="overwrite" />{t('marketing_automation.migrations.conflict.overwrite', 'Overwrite profile data')}</label>
                      </RadioGroup>
                      <Alert><AlertDescription>{t('marketing_automation.migrations.unsubLock', 'Unsubscribed status is never overwritten with subscribed, regardless of merge strategy.')}</AlertDescription></Alert>
                      <Select value={missingConsent} onValueChange={setMissingConsent}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unrecorded">{t('marketing_automation.migrations.consent.unrecorded', 'Save as no recorded decision')}</SelectItem>
                          <SelectItem value="doi">{t('marketing_automation.migrations.consent.doi', 'Mark for a new double opt-in')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </TabsContent>
                    <TabsContent value="mapping">
                      <p className="text-sm">{t('marketing_automation.migrations.mappingHint', 'Source fields map onto CRM first name, last name, phone and country.')}</p>
                    </TabsContent>
                    <TabsContent value="templates" className="flex flex-wrap gap-2">
                      <Badge>{t('marketing_automation.migrations.pill.email', 'Customer email')}</Badge>
                      <Badge>{t('marketing_automation.migrations.pill.firstName', 'Customer first name')}</Badge>
                      <Badge>{t('marketing_automation.migrations.pill.unsubscribe', 'Unsubscribe link')}</Badge>
                    </TabsContent>
                  </Tabs>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="space-y-3">
                  {[
                    t('marketing_automation.migrations.phase.suppression', 'Suppressions'),
                    t('marketing_automation.migrations.phase.contacts', 'Contacts and consents'),
                    t('marketing_automation.migrations.phase.lists', 'Lists'),
                    t('marketing_automation.migrations.phase.templates', 'Templates'),
                  ].map((label) => (
                    <div key={label} className="space-y-1">
                      <div className="text-sm">{label}</div>
                      <Progress value={summary ? 100 : 20} />
                    </div>
                  ))}
                  {runId ? <Button variant="outline" onClick={() => void runMutation(() => apiCallOrThrow(`/api/marketing_automation/migrations/${runId}/stop`, { method: 'POST' }))}>{t('marketing_automation.migrations.stop', 'Stop after the current chunk')}</Button> : null}
                </div>
              ) : null}

              {step === 4 ? (
                <div className="space-y-3">
                  <Alert><AlertDescription>{t('marketing_automation.migrations.done', 'Migration finished. Suppressions stay protected during rollback.')}</AlertDescription></Alert>
                  {runId ? (
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" onClick={() => void runMutation(() => apiCallOrThrow(`/api/marketing_automation/migrations/${runId}/erase-key`, { method: 'DELETE' }))}>{t('marketing_automation.migrations.eraseKey', 'Delete source API key')}</Button>
                      <Button variant="destructive" onClick={() => setRollbackOpen(true)}>{t('marketing_automation.migrations.rollback', 'Roll back migration')}</Button>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <div className="sticky bottom-0 mt-6 flex items-center justify-between gap-2 border-t bg-background py-3">
                {step > 0 && step !== 3 ? <Button variant="outline" onClick={() => setStep(step - 1)}>{t('marketing_automation.migrations.back', 'Back')}</Button> : <span />}
                {step < 4 ? (
                  <Button disabled={!provider} onClick={() => {
                    if (step === 0 && mode === 'api' && provider) {
                      void runMutation(() => apiCallOrThrow('/api/marketing_automation/migrations/source', {
                        method: 'POST', headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({ provider, apiKey }),
                      })).then(() => setStep(1))
                      return
                    }
                    if (step === 1 && provider) {
                      void runMutation(() => apiCallOrThrow<{ id: string; summary: Record<string, number> }>('/api/marketing_automation/migrations/dry-run', {
                        method: 'POST', headers: { 'content-type': 'application/json' },
                        body: JSON.stringify({ provider, connectionMode: mode, files, includeContacts, includeLists, includeTemplates }),
                      })).then((result) => { setRunId(result.result?.id ?? null); setSummary(result.result?.summary ?? null); setStep(2) })
                      return
                    }
                    if (step === 2) { setConfirmOpen(true); return }
                    setStep(step + 1)
                  }}>{t('marketing_automation.migrations.next', 'Next')}</Button>
                ) : null}
              </div>
            </>
          )}

          <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>{t('marketing_automation.migrations.confirmTitle', 'Start migration')}</DialogTitle></DialogHeader>
              <p className="text-sm">{t('marketing_automation.migrations.confirmBody', 'Suppressions import first. Contacts, lists and templates follow.')}</p>
              <DialogFooter>
                <Button onClick={() => {
                  if (!runId) return
                  void runMutation(() => apiCallOrThrow('/api/marketing_automation/migrations/execute', {
                    method: 'POST', headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ id: runId }),
                  })).then(() => { setConfirmOpen(false); setStep(3); window.setTimeout(() => setStep(4), 400) })
                }}>{t('marketing_automation.migrations.run', 'Run migration')}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <Dialog open={rollbackOpen} onOpenChange={setRollbackOpen}>
            <DialogContent>
              <DialogHeader><DialogTitle>{t('marketing_automation.migrations.rollback', 'Roll back migration')}</DialogTitle></DialogHeader>
              <Alert><AlertDescription>{t('marketing_automation.migrations.rollbackProtect', 'Imported suppressions stay active.')}</AlertDescription></Alert>
              <Textarea value={reason} onChange={(event) => setReason(event.target.value)} />
              <DialogFooter>
                <Button variant="destructive" disabled={reason.trim().length < 3} onClick={() => {
                  if (!runId) return
                  void runMutation(() => apiCallOrThrow(`/api/marketing_automation/migrations/${runId}/rollback`, {
                    method: 'POST', headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ reason }),
                  })).then(() => setRollbackOpen(false))
                }}>{t('marketing_automation.migrations.confirmRollback', 'Confirm rollback')}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Tooltip>
            <TooltipTrigger asChild><span className="sr-only">{t('marketing_automation.migrations.title', 'Migration Studio')}</span></TooltipTrigger>
            <TooltipContent>{t('marketing_automation.migrations.subtitle', 'Safe migration from Klaviyo, Mailchimp, Brevo and HubSpot — always suppression-first.')}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </PageBody>
    </Page>
  )
}
