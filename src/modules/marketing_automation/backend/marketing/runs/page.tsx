'use client'

import * as React from 'react'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { LoadingMessage } from '@open-mercato/ui/backend/detail/LoadingMessage'
import { ErrorMessage } from '@open-mercato/ui/backend/detail/ErrorMessage'
import { EmptyState } from '@open-mercato/ui/backend/EmptyState'
import { apiCall } from '@open-mercato/ui/backend/utils/apiCall'
import { Badge } from '@open-mercato/ui/primitives/badge'
import { Button } from '@open-mercato/ui/primitives/button'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { MarketingSubNav } from '../../../components/MarketingNav'

type RunItem = {
  id: string
  campaignId: string
  campaignName: string
  subjectEntityId: string | null
  triggerEventId: string
  status: string
  currentStepIndex: number
  attempts: number
  lastError: string | null
  resumeAt: string | null
  startedAt: string
}

type DeadLetterItem = {
  id: string
  source: string
  eventId: string | null
  error: string
  createdAt: string
}

export default function MarketingRunsPage() {
  const t = useT()
  const [runs, setRuns] = React.useState<RunItem[]>([])
  const [deadLetters, setDeadLetters] = React.useState<DeadLetterItem[]>([])
  const [statusFilter, setStatusFilter] = React.useState('all')
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await apiCall<{ items: RunItem[]; deadLetters: DeadLetterItem[] }>(
      `/api/marketing_automation/runs?status=${encodeURIComponent(statusFilter)}`,
    )
    if (!res.ok || !res.result) {
      setError('Failed to load campaign runs')
      setLoading(false)
      return
    }
    setRuns(res.result.items)
    setDeadLetters(res.result.deadLetters)
    setLoading(false)
  }, [statusFilter])

  React.useEffect(() => {
    void load()
  }, [load])

  return (
    <Page>
      <PageBody>
        <div className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">{t('marketing_automation.nav.runs', 'Campaign Runs')}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Inspect active, waiting, completed, and dead-lettered journey runs.
          </p>
        </div>

        <MarketingSubNav />

        <div className="flex flex-wrap gap-2 mb-4">
          {['all', 'running', 'waiting', 'completed', 'dead'].map((st) => (
            <Button key={st} size="sm" variant={statusFilter === st ? 'default' : 'outline'} onClick={() => setStatusFilter(st)}>
              {st}
            </Button>
          ))}
        </div>

        {loading ? (
          <LoadingMessage label="Loading runs..." />
        ) : error ? (
          <ErrorMessage label={error} />
        ) : runs.length === 0 ? (
          <EmptyState
            title="No campaign runs recorded yet"
            description="Publish a campaign and trigger an event or run a scheduled sweep to observe journey execution here."
          />
        ) : (
          <div className="rounded-lg border border-border bg-card overflow-x-auto mb-6">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Campaign</th>
                  <th className="px-4 py-3">Trigger</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Step</th>
                  <th className="px-4 py-3">Attempts</th>
                  <th className="px-4 py-3">Started</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {runs.map((run) => (
                  <tr key={run.id}>
                    <td className="px-4 py-3 font-medium">{run.campaignName}</td>
                    <td className="px-4 py-3 text-xs font-mono">{run.triggerEventId}</td>
                    <td className="px-4 py-3">
                      <Badge variant={run.status === 'dead' ? 'destructive' : run.status === 'completed' ? 'default' : 'secondary'}>
                        {run.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 tabular-nums">{run.currentStepIndex}</td>
                    <td className="px-4 py-3 tabular-nums">{run.attempts}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(run.startedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {deadLetters.length > 0 ? (
          <div className="rounded-lg border border-border bg-card p-4 space-y-2">
            <h2 className="text-sm font-semibold">Recent Dead Letters</h2>
            <ul className="space-y-1 text-xs">
              {deadLetters.map((dl) => (
                <li key={dl.id} className="rounded border border-border p-2 flex justify-between gap-2">
                  <span>
                    <Badge variant="destructive">{dl.source}</Badge> {dl.eventId ?? '—'}: {dl.error}
                  </span>
                  <span className="text-muted-foreground">{new Date(dl.createdAt).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </PageBody>
    </Page>
  )
}
