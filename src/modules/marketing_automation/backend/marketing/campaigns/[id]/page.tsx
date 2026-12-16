'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { LoadingMessage } from '@open-mercato/ui/backend/detail/LoadingMessage'
import { ErrorMessage } from '@open-mercato/ui/backend/detail/ErrorMessage'
import { flash } from '@open-mercato/ui/backend/FlashMessages'
import { apiCall } from '@open-mercato/ui/backend/utils/apiCall'
import { Button } from '@open-mercato/ui/primitives/button'
import { Badge } from '@open-mercato/ui/primitives/badge'
import { Input } from '@open-mercato/ui/primitives/input'
import { Textarea } from '@open-mercato/ui/primitives/textarea'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { MarketingSubNav } from '../../../../components/MarketingNav'
import {
  addStepToVariant,
  deriveCanvasGraph,
  findStepInTree,
  moveStepInTree,
  removeStepFromTree,
  updateStepInTree,
} from '../../../../lib/engine/canvas-tree'
import type { CampaignDefinition, CampaignStep, SplitVariant, StepLogEntry, TriggerSpec } from '../../../../lib/engine/types'

type CampaignDetail = {
  id: string
  name: string
  description: string | null
  isEnabled: boolean
  definition: CampaignDefinition
  triggers: TriggerSpec[]
  waitingRuns: number
  updatedAt: string
}

type PalettePayload = {
  triggers: Array<{ eventId: string; labelKey: string; category: string }>
  sweepSources: Array<{ id: string; labelKey: string; defaultSchedule: string }>
  steps: Array<{ type: string; labelKey: string; category: string }>
}

type PreviewResponse = {
  subject: { exists: boolean; hasEmail: boolean; tagCount: number }
  wouldEnter: boolean
  variantChoices: Record<string, string>
  preview: { entries: StepLogEntry[]; truncated: boolean; completed: boolean }
}

type AnalyticsResponse = {
  windowDays: number
  funnel: {
    runsStarted: number
    runsCompleted: number
    runsWaiting: number
    runsDead: number
    messagesSent: number
    messagesSuppressed: number
    uniqueOpens: number
    uniqueClicks: number
  }
  dailySeries: Array<{ day: string; sent: number; opened: number; clicked: number }>
  topLinks: Array<{ url: string; clicks: number; uniqueRuns: number }>
  nps: { responses: number; promoters: number; passives: number; detractors: number; nps: number | null }
  splitResults: Array<{
    stepId: string
    lanes: Array<{ variantKey: string; recipients: number; uniqueOpens: number; uniqueClicks: number }>
    winner: { status: string; variantKey?: string }
  }>
}

function createDefaultStep(type: string): CampaignStep {
  const id = `step-${type}-${Date.now().toString(36)}`
  switch (type) {
    case 'send_email':
      return { id, type, label: 'Send email', params: { subject: 'Hello {{customer.displayName}}', html: '<p>Your message here.</p>', trackOpens: true, trackClicks: true } }
    case 'wait':
      return { id, type, label: 'Wait 1 day', params: { durationMinutes: 1440 } }
    case 'add_tag':
      return { id, type, label: 'Add tag', params: { tagId: 'engaged' } }
    case 'add_points':
      return { id, type, label: 'Add points', params: { points: 10, reason: 'Campaign reward' } }
    case 'assign_owner':
      return { id, type, label: 'Assign owner', params: { ownerUserId: '' } }
    case 'notify':
      return { id, type, label: 'Notify team', params: { title: 'Campaign milestone', body: 'Customer reached milestone.' } }
    case 'emit_signal':
      return { id, type, label: 'Emit webhook signal', params: { topic: 'campaign.milestone' } }
    case 'issue_referral':
      return { id, type, label: 'Issue referral code', params: { prefix: 'REF' } }
    case 'nps_survey':
      return { id, type, label: 'Ask NPS question', params: { subject: 'Quick feedback', question: 'How likely are you to recommend us?' } }
    case 'split':
      return {
        id,
        type,
        label: 'A/B Split',
        params: {
          variants: [
            { key: 'lane_a', label: 'Variant A', weight: 50, steps: [] },
            { key: 'lane_b', label: 'Variant B', weight: 50, steps: [] },
          ],
        },
      }
    default:
      return { id, type, label: type, params: {} }
  }
}

export default function CampaignEditorPage({ params }: { params?: { id?: string } }) {
  const pathname = usePathname()
  const campaignId = params?.id ?? pathname?.split('/').filter(Boolean).pop() ?? ''
  const t = useT()

  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState<string | null>(null)
  const [tab, setTab] = React.useState<'builder' | 'preview' | 'analytics'>('builder')
  const [palette, setPalette] = React.useState<PalettePayload | null>(null)

  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [isEnabled, setIsEnabled] = React.useState(false)
  const [updatedAt, setUpdatedAt] = React.useState('')
  const [waitingRuns, setWaitingRuns] = React.useState(0)
  const [triggers, setTriggers] = React.useState<TriggerSpec[]>([])
  const [definition, setDefinition] = React.useState<CampaignDefinition>({ steps: [], reentryPolicy: 'once' })
  const [selectedNodeId, setSelectedNodeId] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [validationIssues, setValidationIssues] = React.useState<Array<{ code: string; detail?: string }>>([])

  const [previewSubjectId, setPreviewSubjectId] = React.useState('')
  const [previewResult, setPreviewResult] = React.useState<PreviewResponse | null>(null)
  const [previewLoading, setPreviewLoading] = React.useState(false)

  const [analytics, setAnalytics] = React.useState<AnalyticsResponse | null>(null)
  const [analyticsLoading, setAnalyticsLoading] = React.useState(false)

  const loadData = React.useCallback(async () => {
    if (!campaignId) return
    setLoading(true)
    setError(null)
    const [detailRes, paletteRes] = await Promise.all([
      apiCall<CampaignDetail>(`/api/marketing_automation/campaigns/${campaignId}`),
      apiCall<PalettePayload>('/api/marketing_automation/palette'),
    ])
    if (!detailRes.ok || !detailRes.result) {
      setError(t('marketing_automation.errors.loadFailed', 'Failed to load campaign'))
      setLoading(false)
      return
    }
    const c = detailRes.result
    setName(c.name)
    setDescription(c.description ?? '')
    setIsEnabled(c.isEnabled)
    setUpdatedAt(c.updatedAt)
    setWaitingRuns(c.waitingRuns)
    setTriggers(c.triggers ?? [])
    setDefinition({
      audience: c.definition?.audience ?? null,
      steps: Array.isArray(c.definition?.steps) ? c.definition.steps : [],
      reentryPolicy: c.definition?.reentryPolicy ?? 'once',
      reentryCooldownDays: c.definition?.reentryCooldownDays ?? null,
      sendPolicy: c.definition?.sendPolicy ?? {},
      layout: c.definition?.layout,
    })
    if (paletteRes.ok && paletteRes.result) setPalette(paletteRes.result)
    setLoading(false)
  }, [campaignId, t])

  React.useEffect(() => {
    void loadData()
  }, [loadData])

  const loadAnalytics = React.useCallback(async () => {
    if (!campaignId) return
    setAnalyticsLoading(true)
    const res = await apiCall<AnalyticsResponse>(`/api/marketing_automation/campaigns/${campaignId}/analytics?windowDays=30`)
    if (res.ok && res.result) setAnalytics(res.result)
    setAnalyticsLoading(false)
  }, [campaignId])

  React.useEffect(() => {
    if (tab === 'analytics') void loadAnalytics()
  }, [tab, loadAnalytics])

  const graph = React.useMemo(
    () =>
      deriveCanvasGraph({
        triggers,
        hasAudience: Boolean(definition.audience),
        steps: definition.steps,
        layout: definition.layout,
      }),
    [triggers, definition],
  )

  const selectedStep = React.useMemo(
    () => (selectedNodeId ? findStepInTree(definition.steps, selectedNodeId) : null),
    [definition.steps, selectedNodeId],
  )

  async function handleSave() {
    if (!campaignId) return
    setSaving(true)
    setValidationIssues([])
    const res = await apiCall<{ updatedAt: string; version: number; waitingRuns: number; issues?: Array<{ code: string; detail?: string }> }>(
      `/api/marketing_automation/campaigns/${campaignId}/save-graph`,
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(updatedAt ? { 'x-if-unmodified-since': updatedAt } : {}),
        },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
          triggers,
          definition,
        }),
      },
    )
    setSaving(false)
    if (!res.ok) {
      if (res.status === 409) {
        flash(t('marketing_automation.errors.conflict', 'Campaign was modified elsewhere; reload to merge changes.'), 'error')
      } else {
        setValidationIssues(res.result?.issues ?? [])
        flash(t('marketing_automation.errors.saveFailed', 'Campaign validation failed — check issues below.'), 'error')
      }
      return
    }
    if (res.result?.updatedAt) setUpdatedAt(res.result.updatedAt)
    if (typeof res.result?.waitingRuns === 'number') setWaitingRuns(res.result.waitingRuns)
    flash(t('marketing_automation.campaign.saved', 'Campaign journey saved'), 'success')
  }

  async function handleToggleEnabled() {
    if (!campaignId) return
    const res = await apiCall<{ isEnabled: boolean; updatedAt: string }>(`/api/marketing_automation/campaigns/${campaignId}/enabled`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isEnabled: !isEnabled }),
    })
    if (!res.ok || !res.result) {
      flash(t('marketing_automation.errors.saveFailed', 'Could not change campaign state'), 'error')
      return
    }
    setIsEnabled(res.result.isEnabled)
    setUpdatedAt(res.result.updatedAt)
    flash(res.result.isEnabled ? 'Campaign enabled' : 'Campaign disabled', 'success')
  }

  async function handleTestSend() {
    if (!campaignId) return
    const res = await apiCall<{ sent: boolean; subject: string; error?: string }>(
      `/api/marketing_automation/campaigns/${campaignId}/test-send`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stepId: selectedStep?.type === 'send_email' ? selectedStep.id : undefined }),
      },
    )
    if (!res.ok) {
      flash(res.result?.error ?? 'Test send failed (configure an email channel first)', 'error')
      return
    }
    flash(`Test email sent to your address (${res.result?.subject ?? ''})`, 'success')
  }

  async function handleRunPreview() {
    if (!campaignId || !previewSubjectId.trim()) return
    setPreviewLoading(true)
    const res = await apiCall<PreviewResponse>(`/api/marketing_automation/campaigns/${campaignId}/test-dispatch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subjectEntityId: previewSubjectId.trim() }),
    })
    setPreviewLoading(false)
    if (!res.ok || !res.result) {
      flash('Preview failed — ensure a valid customer UUID is provided', 'error')
      return
    }
    setPreviewResult(res.result)
  }

  if (loading) {
    return (
      <Page>
        <PageBody>
          <LoadingMessage label={t('common.loading', 'Loading campaign...')} />
        </PageBody>
      </Page>
    )
  }

  if (error) {
    return (
      <Page>
        <PageBody>
          <ErrorMessage label={error} />
        </PageBody>
      </Page>
    )
  }

  const canvasWidth = Math.max(760, ...graph.nodes.map((n) => n.x + 260))
  const canvasHeight = Math.max(480, ...graph.nodes.map((n) => n.y + 120))

  return (
    <Page>
      <PageBody>
        <MarketingSubNav />

        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <div className="flex flex-wrap items-center gap-3 min-w-0">
            <Link href="/backend/marketing" className="text-sm text-muted-foreground hover:underline">
              ← {t('marketing_automation.nav.campaigns', 'Campaigns')}
            </Link>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-72 font-semibold"
              aria-label="Campaign name"
            />
            <Badge variant={isEnabled ? 'default' : 'secondary'}>
              {isEnabled ? 'Enabled' : 'Draft'}
            </Badge>
            {waitingRuns > 0 ? (
              <span className="text-xs text-muted-foreground">{waitingRuns} waiting runs</span>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleTestSend}>
              Test send to me
            </Button>
            <Button variant="outline" size="sm" onClick={handleToggleEnabled}>
              {isEnabled ? 'Disable' : 'Publish / Enable'}
            </Button>
            <Button size="sm" disabled={saving} onClick={handleSave}>
              {saving ? 'Saving...' : 'Save journey'}
            </Button>
          </div>
        </div>

        {validationIssues.length > 0 ? (
          <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-3 mb-4 text-sm">
            <div className="font-medium mb-1">Save-time validation issues:</div>
            <ul className="list-disc pl-5 space-y-0.5 text-xs">
              {validationIssues.map((issue, idx) => (
                <li key={`${issue.code}-${idx}`}>
                  {issue.code}
                  {issue.detail ? ` (${issue.detail})` : ''}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex items-center gap-2 border-b border-border pb-3 mb-5">
          {([
            ['builder', 'Journey Canvas'],
            ['preview', 'Journey Preview'],
            ['analytics', 'Analytics & A/B Results'],
          ] as const).map(([key, label]) => (
            <Button key={key} size="sm" variant={tab === key ? 'default' : 'outline'} onClick={() => setTab(key)}>
              {label}
            </Button>
          ))}
        </div>

        {tab === 'builder' ? (
          <div className="grid gap-4 lg:grid-cols-[240px_1fr_320px]">
            {/* Left Palette */}
            <aside className="rounded-lg border border-border bg-card p-4 space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                  Add Trigger
                </h3>
                <div className="space-y-1.5">
                  {(palette?.triggers ?? []).slice(0, 6).map((tr) => (
                    <button
                      key={tr.eventId}
                      type="button"
                      onClick={() => {
                        if (!triggers.some((existing) => existing.kind === 'event' && existing.eventId === tr.eventId)) {
                          setTriggers((prev) => [...prev, { kind: 'event', eventId: tr.eventId }])
                        }
                      }}
                      className="w-full rounded border border-border px-2.5 py-1.5 text-left text-xs hover:bg-muted"
                    >
                      + {tr.eventId}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setTriggers((prev) => [
                        ...prev,
                        { kind: 'schedule', scheduleValue: '1d', sweepSource: 'customers' },
                      ])
                    }
                    className="w-full rounded border border-dashed border-border px-2.5 py-1.5 text-left text-xs hover:bg-muted"
                  >
                    + Scheduled sweep (1d)
                  </button>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-2">
                  Add Step
                </h3>
                <div className="grid grid-cols-1 gap-1.5">
                  {(palette?.steps ?? []).map((st) => (
                    <button
                      key={st.type}
                      type="button"
                      onClick={() => {
                        const created = createDefaultStep(st.type)
                        setDefinition((prev) => ({ ...prev, steps: [...prev.steps, created] }))
                        setSelectedNodeId(created.id)
                      }}
                      className="w-full rounded border border-border px-2.5 py-1.5 text-left text-xs hover:bg-muted"
                    >
                      + {st.type}
                    </button>
                  ))}
                </div>
              </div>
            </aside>

            {/* Visual Spine & Split Canvas */}
            <div className="rounded-lg border border-border bg-muted/20 overflow-auto p-4 min-h-[520px]">
              <div className="relative" style={{ width: canvasWidth, height: canvasHeight }}>
                <svg className="absolute inset-0 pointer-events-none" width={canvasWidth} height={canvasHeight}>
                  {graph.edges.map((edge) => {
                    const src = graph.nodes.find((n) => n.id === edge.source)
                    const dst = graph.nodes.find((n) => n.id === edge.target)
                    if (!src || !dst) return null
                    const x1 = src.x + 110
                    const y1 = src.y + 56
                    const x2 = dst.x + 110
                    const y2 = dst.y
                    return (
                      <g key={edge.id}>
                        <path
                          d={`M ${x1} ${y1} C ${x1} ${(y1 + y2) / 2}, ${x2} ${(y1 + y2) / 2}, ${x2} ${y2}`}
                          fill="none"
                          stroke="currentColor"
                          className="text-border"
                          strokeWidth={2}
                        />
                        {edge.label ? (
                          <text
                            x={(x1 + x2) / 2}
                            y={(y1 + y2) / 2 - 4}
                            textAnchor="middle"
                            className="fill-muted-foreground text-[10px]"
                          >
                            {edge.label}
                          </text>
                        ) : null}
                      </g>
                    )
                  })}
                </svg>

                {graph.nodes.map((node) => {
                  const isSelected = selectedNodeId === node.id
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => setSelectedNodeId(node.id)}
                      style={{ left: node.x, top: node.y, width: 220 }}
                      className={`absolute rounded-lg border p-3 text-left shadow-xs transition-colors ${
                        isSelected
                          ? 'border-primary bg-card ring-2 ring-primary/30'
                          : 'border-border bg-card hover:border-foreground/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {node.kind === 'step' ? node.stepType : node.kind}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs font-medium truncate">{node.label}</div>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Right Inspector */}
            <aside className="rounded-lg border border-border bg-card p-4 space-y-4">
              {selectedStep ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">Step: {selectedStep.type}</h3>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDefinition((prev) => ({ ...prev, steps: moveStepInTree(prev.steps, selectedStep.id, 'up') }))}
                      >
                        ↑
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDefinition((prev) => ({ ...prev, steps: moveStepInTree(prev.steps, selectedStep.id, 'down') }))}
                      >
                        ↓
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setDefinition((prev) => ({ ...prev, steps: removeStepFromTree(prev.steps, selectedStep.id) }))
                          setSelectedNodeId(null)
                        }}
                      >
                        ✕
                      </Button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Label</label>
                    <Input
                      value={selectedStep.label ?? ''}
                      onChange={(e) =>
                        setDefinition((prev) => ({
                          ...prev,
                          steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({ ...s, label: e.target.value })),
                        }))
                      }
                    />
                  </div>

                  {selectedStep.type === 'send_email' ? (
                    <>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">Subject</label>
                        <Input
                          value={String(selectedStep.params.subject ?? '')}
                          onChange={(e) =>
                            setDefinition((prev) => ({
                              ...prev,
                              steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({
                                ...s,
                                params: { ...s.params, subject: e.target.value },
                              })),
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">HTML Body</label>
                        <Textarea
                          rows={5}
                          value={String(selectedStep.params.html ?? '')}
                          onChange={(e) =>
                            setDefinition((prev) => ({
                              ...prev,
                              steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({
                                ...s,
                                params: { ...s.params, html: e.target.value },
                              })),
                            }))
                          }
                        />
                      </div>
                    </>
                  ) : null}

                  {selectedStep.type === 'wait' ? (
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Duration (minutes)</label>
                      <Input
                        type="number"
                        value={Number(selectedStep.params.durationMinutes ?? 60)}
                        onChange={(e) =>
                          setDefinition((prev) => ({
                            ...prev,
                            steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({
                              ...s,
                              params: { ...s.params, durationMinutes: Number(e.target.value) },
                            })),
                          }))
                        }
                      />
                    </div>
                  ) : null}

                  {selectedStep.type === 'add_points' ? (
                    <>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">Points</label>
                        <Input
                          type="number"
                          value={Number(selectedStep.params.points ?? 10)}
                          onChange={(e) =>
                            setDefinition((prev) => ({
                              ...prev,
                              steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({
                                ...s,
                                params: { ...s.params, points: Number(e.target.value) },
                              })),
                            }))
                          }
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground">Reason</label>
                        <Input
                          value={String(selectedStep.params.reason ?? '')}
                          onChange={(e) =>
                            setDefinition((prev) => ({
                              ...prev,
                              steps: updateStepInTree(prev.steps, selectedStep.id, (s) => ({
                                ...s,
                                params: { ...s.params, reason: e.target.value },
                              })),
                            }))
                          }
                        />
                      </div>
                    </>
                  ) : null}

                  {selectedStep.type === 'split' ? (
                    <div className="space-y-2">
                      <div className="text-xs font-medium text-muted-foreground">A/B Split Lanes</div>
                      {((selectedStep.params.variants as SplitVariant[]) ?? []).map((variant) => (
                        <div key={variant.key} className="rounded border border-border p-2 space-y-1.5">
                          <div className="flex items-center justify-between text-xs font-medium">
                            <span>
                              {variant.label || variant.key} ({variant.weight}%)
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                const child = createDefaultStep('send_email')
                                setDefinition((prev) => ({
                                  ...prev,
                                  steps: addStepToVariant(prev.steps, selectedStep.id, variant.key, child),
                                }))
                              }}
                            >
                              + Email
                            </Button>
                          </div>
                          <div className="text-[11px] text-muted-foreground">{variant.steps.length} step(s) in lane</div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold">Campaign Send Policy & Triggers</h3>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Description</label>
                    <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Re-entry policy</label>
                    <select
                      className="mt-1 w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-sm"
                      value={definition.reentryPolicy ?? 'once'}
                      onChange={(e) =>
                        setDefinition((prev) => ({
                          ...prev,
                          reentryPolicy: e.target.value as CampaignDefinition['reentryPolicy'],
                        }))
                      }
                    >
                      <option value="once">Once per customer</option>
                      <option value="cooldown">Cooldown window</option>
                      <option value="unlimited">Unlimited</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Quiet start (h)</label>
                      <Input
                        type="number"
                        min={0}
                        max={23}
                        value={definition.sendPolicy?.quietHoursStart ?? ''}
                        onChange={(e) =>
                          setDefinition((prev) => ({
                            ...prev,
                            sendPolicy: {
                              ...prev.sendPolicy,
                              quietHoursStart: e.target.value === '' ? null : Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Quiet end (h)</label>
                      <Input
                        type="number"
                        min={0}
                        max={23}
                        value={definition.sendPolicy?.quietHoursEnd ?? ''}
                        onChange={(e) =>
                          setDefinition((prev) => ({
                            ...prev,
                            sendPolicy: {
                              ...prev.sendPolicy,
                              quietHoursEnd: e.target.value === '' ? null : Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Max / day</label>
                      <Input
                        type="number"
                        min={0}
                        value={definition.sendPolicy?.maxMessagesPerDay ?? ''}
                        onChange={(e) =>
                          setDefinition((prev) => ({
                            ...prev,
                            sendPolicy: {
                              ...prev.sendPolicy,
                              maxMessagesPerDay: e.target.value === '' ? null : Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Max / week</label>
                      <Input
                        type="number"
                        min={0}
                        value={definition.sendPolicy?.maxMessagesPerWeek ?? ''}
                        onChange={(e) =>
                          setDefinition((prev) => ({
                            ...prev,
                            sendPolicy: {
                              ...prev.sendPolicy,
                              maxMessagesPerWeek: e.target.value === '' ? null : Number(e.target.value),
                            },
                          }))
                        }
                      />
                    </div>
                  </div>
                  {triggers.length > 0 ? (
                    <div className="space-y-1.5 pt-2 border-t border-border">
                      <div className="text-xs font-medium text-muted-foreground">Active Triggers</div>
                      {triggers.map((tr, idx) => (
                        <div key={idx} className="flex items-center justify-between rounded border border-border px-2 py-1 text-xs">
                          <span className="truncate">
                            {tr.kind === 'event' ? tr.eventId : `${tr.sweepSource} (${tr.scheduleValue})`}
                          </span>
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => setTriggers((prev) => prev.filter((_, i) => i !== idx))}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}
            </aside>
          </div>
        ) : tab === 'preview' ? (
          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <h2 className="text-base font-semibold">Journey Preview (zero side effects)</h2>
            <p className="text-sm text-muted-foreground">
              Runs the real executor with recording effects and a virtual clock across waits, quiet hours, and caps.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={previewSubjectId}
                onChange={(e) => setPreviewSubjectId(e.target.value)}
                placeholder="Customer entity UUID"
                className="max-w-md"
              />
              <Button disabled={previewLoading || !previewSubjectId.trim()} onClick={handleRunPreview}>
                {previewLoading ? 'Simulating...' : 'Run journey preview'}
              </Button>
            </div>
            {previewResult ? (
              <div className="space-y-3 pt-2 border-t border-border">
                <div className="flex flex-wrap gap-3 text-sm">
                  <Badge variant={previewResult.wouldEnter ? 'default' : 'secondary'}>
                    {previewResult.wouldEnter ? 'Would enter campaign' : 'Would NOT enter'}
                  </Badge>
                  <span>Customer exists: {previewResult.subject.exists ? 'Yes' : 'No'}</span>
                  <span>Has email: {previewResult.subject.hasEmail ? 'Yes' : 'No'}</span>
                  <span>Tags: {previewResult.subject.tagCount}</span>
                </div>
                <ol className="space-y-2">
                  {previewResult.preview.entries.map((entry, idx) => (
                    <li key={`${entry.stepId}-${idx}`} className="rounded border border-border p-3 text-xs flex flex-wrap justify-between gap-2">
                      <div>
                        <span className="font-semibold">{entry.stepType}</span> ({entry.stepId}) —{' '}
                        <Badge variant="outline">{entry.status}</Badge>
                        {entry.reason ? <span className="ml-2 text-muted-foreground">{entry.reason}</span> : null}
                      </div>
                      <div className="text-muted-foreground tabular-nums">
                        {new Date(entry.at).toLocaleString()}
                        {entry.resumeAt ? ` → resumes ${new Date(entry.resumeAt).toLocaleString()}` : ''}
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4">
            {analyticsLoading ? (
              <LoadingMessage label="Loading analytics..." />
            ) : analytics ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    ['Runs started', analytics.funnel.runsStarted],
                    ['Completed', analytics.funnel.runsCompleted],
                    ['Messages sent', analytics.funnel.messagesSent],
                    ['Suppressed', analytics.funnel.messagesSuppressed],
                    ['Unique opens', analytics.funnel.uniqueOpens],
                    ['Unique clicks', analytics.funnel.uniqueClicks],
                    ['NPS responses', analytics.nps.responses],
                    ['NPS score', analytics.nps.nps ?? '—'],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="rounded-lg border border-border bg-card p-4">
                      <div className="text-xs text-muted-foreground">{label}</div>
                      <div className="mt-1 text-2xl font-semibold tabular-nums">{val}</div>
                    </div>
                  ))}
                </div>
                {analytics.splitResults.length > 0 ? (
                  <div className="rounded-lg border border-border bg-card p-4 space-y-2">
                    <h3 className="text-sm font-semibold">A/B Split Outcomes</h3>
                    {analytics.splitResults.map((split) => (
                      <div key={split.stepId} className="space-y-1">
                        <div className="text-xs font-medium">
                          Split {split.stepId} — Winner status: <Badge variant="outline">{split.winner.status}</Badge>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {split.lanes.map((lane) => (
                            <div key={lane.variantKey} className="rounded border border-border p-2.5 text-xs">
                              <div className="font-semibold">{lane.variantKey}</div>
                              <div>
                                Recipients: {lane.recipients} · Opens: {lane.uniqueOpens} · Clicks: {lane.uniqueClicks}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        )}
      </PageBody>
    </Page>
  )
}
