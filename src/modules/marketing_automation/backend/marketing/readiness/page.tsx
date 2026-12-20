'use client'

import * as React from 'react'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { Button } from '@open-mercato/ui/primitives/button'
import { Badge } from '@open-mercato/ui/primitives/badge'
import { Progress } from '@open-mercato/ui/primitives/progress'
import { Alert, AlertDescription } from '@open-mercato/ui/primitives/alert'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@open-mercato/ui/primitives/dialog'
import { StepIndicator } from '@open-mercato/ui/primitives/step-indicator'
import { ComboboxInput } from '@open-mercato/ui/backend/inputs/ComboboxInput'
import { Skeleton } from '@open-mercato/ui/primitives/skeleton'
import { apiCall, apiCallOrThrow } from '@open-mercato/ui/backend/utils/apiCall'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { MarketingSubNav, OVERVIEW_TABS } from '../../../components/MarketingSubNav'
import { useMarketingMutation } from '../../../components/useMarketingMutation'
import { IANA_TIME_ZONES } from '../../../lib/timezone-settings'

type Area = { id: string; score: number; max: number; status: string; fixAction: string | null }
type Report = { score: number; areas: Area[]; queueMode: string; checkedAt: string }

export default function ReadinessPage() {
  const t = useT()
  const runMutation = useMarketingMutation('health')
  const [report, setReport] = React.useState<Report | null>(null)
  const [wizard, setWizard] = React.useState(false)
  const [step, setStep] = React.useState(0)
  const [zone, setZone] = React.useState('Europe/Warsaw')

  const load = React.useCallback((fresh = false) => {
    void apiCall<Report>(`/api/marketing_automation/health${fresh ? '?fresh=1' : ''}`).then((result) => {
      if (result.ok && result.result) {
        setReport(result.result)
        if (result.result.score < 30) setWizard(true)
      }
    })
  }, [])

  React.useEffect(() => { load() }, [load])

  if (!report) return <Page><PageBody><MarketingSubNav items={OVERVIEW_TABS} /><Skeleton className="h-40 w-full" /></PageBody></Page>

  return (
    <Page>
      <PageBody>
        <MarketingSubNav items={OVERVIEW_TABS} />
        <div className="mb-4 flex items-center justify-between gap-2">
          <h1 className="text-lg font-semibold">{t('marketing_automation.readiness.title', 'Production readiness')}</h1>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setWizard(true)}>{t('marketing_automation.readiness.wizard', 'Start 3-minute wizard')}</Button>
            <Button variant="outline" onClick={() => load(true)}>{t('marketing_automation.readiness.recheck', 'Check again')}</Button>
          </div>
        </div>
        <div className="mb-4 rounded-lg border p-4">
          <div className="mb-2 flex items-center gap-2">
            <div className="text-3xl font-semibold">{report.score}%</div>
            <Badge>{report.score === 100 ? t('marketing_automation.readiness.ready', 'Ready') : t('marketing_automation.readiness.attention', 'Needs attention before scaling')}</Badge>
          </div>
          <Progress value={report.score} />
        </div>
        {report.queueMode === 'local' ? (
          <Alert className="mb-4"><AlertDescription>{t('marketing_automation.readiness.localQueue', 'Local queue mode is a warning, not an outage. Redis/BullMQ is recommended above 10k sends.')}</AlertDescription></Alert>
        ) : null}
        <div className="space-y-3">
          {report.areas.map((area) => (
            <div key={area.id} className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <div className="font-medium">{t(`marketing_automation.readiness.area.${area.id}`, area.id)}</div>
                <div className="text-sm text-muted-foreground">{area.score}/{area.max} · {area.status}</div>
              </div>
              {area.fixAction && ['enable_strict_pke_defaults', 'reregister_schedules', 'test_queue_ping'].includes(area.fixAction) ? (
                <Button size="sm" onClick={() => {
                  void runMutation(() => apiCallOrThrow('/api/marketing_automation/health/fix', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ action: area.fixAction }),
                  })).then(() => load(true))
                }}>{t('marketing_automation.readiness.fix', 'Fix now')}</Button>
              ) : area.fixAction === 'open_channel_wizard' ? (
                <Button size="sm" variant="outline" asChild><a href="/backend/marketing/channels">{t('marketing_automation.readiness.openChannels', 'Open channel wizard')}</a></Button>
              ) : area.fixAction === 'open_dns_checker' ? (
                <Button size="sm" variant="outline" asChild><a href="/backend/marketing/channels">{t('marketing_automation.readiness.openDns', 'Open DNS checker')}</a></Button>
              ) : null}
            </div>
          ))}
        </div>
        <Dialog open={wizard} onOpenChange={setWizard}>
          <DialogContent>
            <DialogHeader><DialogTitle>{t('marketing_automation.readiness.wizard', 'Start 3-minute wizard')}</DialogTitle></DialogHeader>
            <StepIndicator
              steps={[
                { id: 'channel', label: t('marketing_automation.readiness.step.channel', 'Channel and DNS'), status: step === 0 ? 'current' : step > 0 ? 'complete' : 'pending' },
                { id: 'zone', label: t('marketing_automation.readiness.step.zone', 'Timezone and quiet hours'), status: step === 1 ? 'current' : step > 1 ? 'complete' : 'pending' },
                { id: 'consent', label: t('marketing_automation.readiness.step.consent', 'PKE and GDPR'), status: step === 2 ? 'current' : step > 2 ? 'complete' : 'pending' },
                { id: 'test', label: t('marketing_automation.readiness.step.test', 'Test send and schedules'), status: step === 3 ? 'current' : 'pending' },
              ]}
              onStepClick={(id) => setStep(id === 'channel' ? 0 : id === 'zone' ? 1 : id === 'consent' ? 2 : 3)}
            />
            {step === 1 ? (
              <ComboboxInput value={zone} onChange={setZone} suggestions={[...IANA_TIME_ZONES]} placeholder={t('marketing_automation.timezone.pick', 'Choose a timezone')} />
            ) : null}
            <DialogFooter>
              <Button variant="outline" disabled={step === 0} onClick={() => setStep((value) => Math.max(0, value - 1))}>{t('marketing_automation.v10.back', 'Back')}</Button>
              {step < 3 ? <Button onClick={() => setStep((value) => value + 1)}>{t('marketing_automation.v10.next', 'Next')}</Button> : (
                <Button onClick={() => {
                  void runMutation(() => apiCallOrThrow('/api/marketing_automation/health/fix', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ action: 'enable_strict_pke_defaults' }),
                  })).then(() => apiCallOrThrow('/api/marketing_automation/health/fix', {
                    method: 'POST',
                    headers: { 'content-type': 'application/json' },
                    body: JSON.stringify({ action: 'reregister_schedules' }),
                  })).then(() => { setWizard(false); load(true) })
                }}>{t('marketing_automation.readiness.finish', 'Run test and activate schedules')}</Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageBody>
    </Page>
  )
}
