'use client'

import * as React from 'react'
import { Button } from '@open-mercato/ui/primitives/button'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { diffCampaignGraphs, type DiffLine } from '../../lib/ai/revision-diff'

export function RevisionDiffPanel({
  before,
  after,
}: {
  before: unknown
  after: unknown
}) {
  const t = useT()
  const lines = diffCampaignGraphs(before, after)
  return (
    <div className="rounded-lg border border-border p-3 text-sm">
      <div className="mb-2 font-medium">{t('marketing_automation.ai.diff.title', 'Differences')}</div>
      {lines.length === 0
        ? <p className="text-muted-foreground">{t('marketing_automation.ai.diff.empty', 'Nothing differs from the last saved version.')}</p>
        : <ul className="space-y-1">{lines.map((line, index) => <li key={`${line.kind}-${line.label}-${index}`}>{labelFor(t, line)}</li>)}</ul>}
    </div>
  )
}

export function AiRevisionDiffModal({
  open,
  before,
  after,
  onClose,
}: {
  open: boolean
  before: unknown
  after: unknown
  onClose: () => void
}) {
  const t = useT()
  const [tab, setTab] = React.useState<'list' | 'json'>('list')
  if (!open) return null
  const lines = diffCampaignGraphs(before, after)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/50 p-4">
      <div className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-xl border border-border bg-card p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-medium text-foreground">{t('marketing_automation.ai.diff.title', 'Differences')}</div>
          <div className="flex gap-1">
            <Button type="button" size="sm" variant={tab === 'list' ? 'default' : 'outline'} onClick={() => setTab('list')}>{t('marketing_automation.ai.diff.list', 'Changes')}</Button>
            <Button type="button" size="sm" variant={tab === 'json' ? 'default' : 'outline'} onClick={() => setTab('json')}>{t('marketing_automation.ai.diff.json', 'JSON')}</Button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-auto text-sm">
          {tab === 'list' ? (
            lines.length === 0
              ? <p className="text-muted-foreground">{t('marketing_automation.ai.diff.empty', 'Nothing differs from the last saved version.')}</p>
              : <ul className="space-y-1">{lines.map((line, index) => <li key={`${line.kind}-${line.label}-${index}`}>{labelFor(t, line)}</li>)}</ul>
          ) : (
            <pre className="whitespace-pre-wrap text-xs text-foreground">{JSON.stringify({ before, after }, null, 2)}</pre>
          )}
        </div>
        <div className="mt-3 flex justify-end">
          <Button type="button" variant="outline" onClick={onClose}>{t('marketing_automation.composer.done', 'Done')}</Button>
        </div>
      </div>
    </div>
  )
}

function labelFor(t: (key: string, fallback?: string) => string, line: DiffLine): string {
  const verb = t(`marketing_automation.ai.diff.kind.${line.kind}`, line.kind)
  const area = t(`marketing_automation.ai.diff.area.${line.area}`, line.area)
  return `${verb}: ${area} ${line.label}`
}
