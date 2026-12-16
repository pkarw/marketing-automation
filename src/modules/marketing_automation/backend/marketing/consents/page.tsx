'use client'

import * as React from 'react'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { LoadingMessage } from '@open-mercato/ui/backend/detail/LoadingMessage'
import { ErrorMessage } from '@open-mercato/ui/backend/detail/ErrorMessage'
import { EmptyState } from '@open-mercato/ui/backend/EmptyState'
import { flash } from '@open-mercato/ui/backend/FlashMessages'
import { apiCall } from '@open-mercato/ui/backend/utils/apiCall'
import { Badge } from '@open-mercato/ui/primitives/badge'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { MarketingSubNav } from '../../../components/MarketingNav'

type ConsentItem = {
  id: string
  subjectEntityId: string
  channel: string
  state: 'subscribed' | 'unsubscribed'
  reason: string | null
  source: string
  updatedAt: string
}

export default function MarketingConsentsPage() {
  const t = useT()
  const [items, setItems] = React.useState<ConsentItem[]>([])
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [subjectEntityId, setSubjectEntityId] = React.useState('')
  const [state, setState] = React.useState<'subscribed' | 'unsubscribed'>('unsubscribed')
  const [reason, setReason] = React.useState('')
  const [saving, setSaving] = React.useState(false)

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(null)
    const res = await apiCall<{ items: ConsentItem[] }>('/api/marketing_automation/consents')
    if (!res.ok || !res.result) {
      setError('Failed to load consent records')
      setLoading(false)
      return
    }
    setItems(res.result.items)
    setLoading(false)
  }, [])

  React.useEffect(() => {
    void load()
  }, [load])

  async function handleRecord(e: React.FormEvent) {
    e.preventDefault()
    if (!subjectEntityId.trim()) return
    setSaving(true)
    const res = await apiCall('/api/marketing_automation/consents', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subjectEntityId: subjectEntityId.trim(),
        channel: 'email',
        state,
        reason: reason.trim() || null,
        source: 'operator',
      }),
    })
    setSaving(false)
    if (!res.ok) {
      flash('Failed to record consent decision (check valid customer UUID)', 'error')
      return
    }
    flash('Consent decision recorded in audit trail', 'success')
    setSubjectEntityId('')
    setReason('')
    void load()
  }

  return (
    <Page>
      <PageBody>
        <div className="mb-4">
          <h1 className="text-2xl font-semibold tracking-tight">{t('marketing_automation.nav.consents', 'Marketing Consents')}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Honor opt-in and unsubscribe requests on a customer&apos;s behalf with an immutable audit trail.
          </p>
        </div>

        <MarketingSubNav />

        <form onSubmit={handleRecord} className="rounded-lg border border-border bg-card p-4 mb-6 grid gap-3 md:grid-cols-4">
          <Input
            value={subjectEntityId}
            onChange={(e) => setSubjectEntityId(e.target.value)}
            placeholder="Customer UUID"
          />
          <select
            className="rounded-md border border-border bg-background px-2.5 py-2 text-sm"
            value={state}
            onChange={(e) => setState(e.target.value as 'subscribed' | 'unsubscribed')}
          >
            <option value="unsubscribed">Unsubscribed (Drop sends)</option>
            <option value="subscribed">Subscribed (Allow sends)</option>
          </select>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Reason (e.g. Phone request)"
          />
          <Button type="submit" disabled={saving || !subjectEntityId.trim()}>
            {saving ? 'Recording...' : 'Record decision'}
          </Button>
        </form>

        {loading ? (
          <LoadingMessage label="Loading consents..." />
        ) : error ? (
          <ErrorMessage label={error} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No consent decisions recorded yet"
            description="Customer one-click unsubscribes and operator consent decisions appear here."
          />
        ) : (
          <div className="rounded-lg border border-border bg-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Customer ID</th>
                  <th className="px-4 py-3">Channel</th>
                  <th className="px-4 py-3">State</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Reason</th>
                  <th className="px-4 py-3">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-mono text-xs">{item.subjectEntityId}</td>
                    <td className="px-4 py-3">{item.channel}</td>
                    <td className="px-4 py-3">
                      <Badge variant={item.state === 'unsubscribed' ? 'destructive' : 'default'}>{item.state}</Badge>
                    </td>
                    <td className="px-4 py-3">{item.source}</td>
                    <td className="px-4 py-3 text-muted-foreground">{item.reason ?? '—'}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(item.updatedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PageBody>
    </Page>
  )
}
