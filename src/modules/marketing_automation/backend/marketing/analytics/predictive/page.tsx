"use client"

import * as React from 'react'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { SectionHeader } from '@open-mercato/ui/backend/SectionHeader'
import { KpiCard, BarChart } from '@open-mercato/ui/backend/charts'
import { ErrorMessage } from '@open-mercato/ui/backend/detail'
import { Button } from '@open-mercato/ui/primitives/button'
import { Skeleton } from '@open-mercato/ui/primitives/skeleton'
import { Progress } from '@open-mercato/ui/primitives/progress'
import { StatusBadge } from '@open-mercato/ui/primitives/status-badge'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@open-mercato/ui/primitives/tooltip'
import { SegmentedControl, SegmentedControlItem } from '@open-mercato/ui/primitives/segmented-control'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@open-mercato/ui/primitives/select'
import { Label } from '@open-mercato/ui/primitives/label'
import { apiCall } from '@open-mercato/ui/backend/utils/apiCall'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { MarketingSubNav, OVERVIEW_TABS } from '../../../../components/MarketingSubNav'
import { BrandSwitcher, readBrandContext } from '../../../../components/BrandSwitcher'
import { useMarketingMutation } from '../../../../components/useMarketingMutation'

type CohortCell = { days: number; retained: number; rate: number | null; revenue: number; inProgress: boolean }
type CohortRow = { key: string; customers: number; windows: CohortCell[] }

function heatColor(rate: number | null): string {
  if (rate == null) return 'bg-muted text-foreground'
  if (rate >= 0.4) return 'bg-indigo-700 text-white'
  if (rate >= 0.25) return 'bg-indigo-500 text-white'
  if (rate >= 0.15) return 'bg-indigo-300 text-foreground'
  return 'bg-indigo-100 text-foreground'
}

export default function PredictivePage() {
  const t = useT()
  const runMutation = useMarketingMutation('predictive')
  const [tab, setTab] = React.useState<'cohorts' | 'predictive' | 'sto'>('cohorts')
  const [groupBy, setGroupBy] = React.useState('month')
  const [metric, setMetric] = React.useState<'rate' | 'revenue'>('rate')
  const [cohorts, setCohorts] = React.useState<CohortRow[]>([])
  const [predictive, setPredictive] = React.useState<{
    collecting?: boolean
    buyerCount?: number
    threshold?: number
    highChurn?: number
    atRiskLtv?: number
    nextOrder14d?: number
    ltvTiers?: Record<string, number>
    contacts?: Array<{ subjectEntityId: string; churnRisk: string; why?: string[]; projectedLtv: number | null; daysSinceLast: number | null; cycleDays: number | null }>
  } | null>(null)
  const [sto, setSto] = React.useState<{ heatmap?: Array<{ dow: number; hour: number; count: number }>; filteredMppOpens?: number; explanation?: { explanation: string; filteredMppOpens: number } } | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState(false)

  const load = React.useCallback(async () => {
    setLoading(true)
    setError(false)
    const channel = readBrandContext()
    const qs = `groupBy=${groupBy}${channel ? `&salesChannelId=${encodeURIComponent(channel)}` : ''}`
    const [c, p, s] = await Promise.all([
      apiCall<{ rows: CohortRow[] }>(`/api/marketing_automation/analytics/cohorts?${qs}`),
      apiCall<NonNullable<typeof predictive>>('/api/marketing_automation/analytics/predictive'),
      apiCall<NonNullable<typeof sto>>('/api/marketing_automation/analytics/sto'),
    ])
    if (!c.ok || !p.ok || !s.ok) setError(true)
    setCohorts(c.result?.rows ?? [])
    setPredictive(p.result ?? null)
    setSto(s.result ?? null)
    setLoading(false)
  }, [groupBy])

  React.useEffect(() => { void load() }, [load])

  const createSegment = async (name: string) => {
    await runMutation(() => apiCall('/api/marketing_automation/segments', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, definition: { operator: 'AND', rules: [] } }),
    }))
  }

  const createWinBackDraft = async (subjectEntityId: string) => {
    await runMutation(() => apiCall('/api/marketing_automation/campaigns', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: t('marketing_automation.predictive.winBackDraft', 'Win-back draft'),
        description: `Win-back draft for ${subjectEntityId}`,
      }),
    }))
  }

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  const heatmap = sto?.heatmap ?? []
  const heatMax = Math.max(1, ...heatmap.map((cell) => cell.count))
  const cellCount = (mondayIndex: number, hour: number) => {
    const jsDow = (mondayIndex + 1) % 7
    return heatmap.find((cell) => cell.dow === jsDow && cell.hour === hour)?.count ?? 0
  }

  return (
    <Page>
      <PageBody>
        <TooltipProvider>
          <BrandSwitcher onChange={() => { void load() }} />
          <MarketingSubNav items={OVERVIEW_TABS} />
          <SectionHeader title={t('marketing_automation.predictive.title', 'Cohorts and prediction')} />
          <SegmentedControl value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
            <SegmentedControlItem value="cohorts">{t('marketing_automation.predictive.cohorts.title', 'Retention cohorts')}</SegmentedControlItem>
            <SegmentedControlItem value="predictive">{t('marketing_automation.predictive.tab', 'LTV and churn')}</SegmentedControlItem>
            <SegmentedControlItem value="sto">{t('marketing_automation.sto.tab', 'Explainable STO')}</SegmentedControlItem>
          </SegmentedControl>
          {loading ? <Skeleton className="mt-4 h-40 w-full" /> : null}
          {error ? <ErrorMessage label={t('marketing_automation.predictive.error', 'Could not load analytics.')} /> : null}
          {tab === 'cohorts' && !loading ? (
            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-3">
                <div>
                  <Label>{t('marketing_automation.predictive.cohorts.groupBy', 'Group by')}</Label>
                  <Select value={groupBy} onValueChange={setGroupBy}>
                    <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="month">{t('marketing_automation.predictive.cohorts.month', 'Acquisition month')}</SelectItem>
                      <SelectItem value="source">{t('marketing_automation.predictive.cohorts.source', 'Acquisition source')}</SelectItem>
                      <SelectItem value="campaign">{t('marketing_automation.predictive.cohorts.campaign', 'First campaign')}</SelectItem>
                      <SelectItem value="channel">{t('marketing_automation.predictive.cohorts.channel', 'Brand')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <SegmentedControl value={metric} onValueChange={(value) => setMetric(value as 'rate' | 'revenue')}>
                  <SegmentedControlItem value="rate">{t('marketing_automation.predictive.cohorts.rate', 'Retention %')}</SegmentedControlItem>
                  <SegmentedControlItem value="revenue">{t('marketing_automation.predictive.cohorts.revenue', 'Net revenue')}</SegmentedControlItem>
                </SegmentedControl>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr>
                      <th className="p-2 text-left">{t('marketing_automation.predictive.cohorts.cohort', 'Cohort')}</th>
                      <th className="p-2">{t('marketing_automation.predictive.cohorts.customers', 'Customers')}</th>
                      {[30, 60, 90, 180].map((days) => <th key={days} className="p-2">{days}d</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {cohorts.map((row) => (
                      <tr key={row.key}>
                        <td className="p-2">{row.key}</td>
                        <td className="p-2 text-center">{row.customers}</td>
                        {row.windows.map((cell) => (
                          <td key={cell.days} className="p-1">
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <button
                                  type="button"
                                  className={`w-full rounded-md p-2 text-center ${heatColor(cell.rate)} ${cell.inProgress ? 'border border-dashed border-border' : ''}`}
                                  onClick={() => { void createSegment(`${row.key} ${cell.days}d`) }}
                                >
                                  {metric === 'rate'
                                    ? `${Math.round((cell.rate ?? 0) * 100)}% (${cell.retained})`
                                    : `${cell.revenue}`}
                                  {cell.inProgress ? ` ${t('marketing_automation.predictive.cohorts.inProgress', '(in progress)')}` : ''}
                                </button>
                              </TooltipTrigger>
                              <TooltipContent>{t('marketing_automation.predictive.cohorts.create_segment', 'Create a segment from this cohort')}</TooltipContent>
                            </Tooltip>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
          {tab === 'predictive' && !loading ? (
            <div className="mt-4 space-y-4">
              {predictive?.collecting ? (
                <div className="rounded-lg border border-border p-4">
                  <StatusBadge variant="warning">{t('marketing_automation.predictive.collecting', 'Collecting data')}</StatusBadge>
                  <p className="mt-2 text-sm">{predictive.buyerCount ?? 0} / {predictive.threshold ?? 20}</p>
                  <Progress value={Math.min(100, ((predictive.buyerCount ?? 0) / (predictive.threshold ?? 20)) * 100)} />
                </div>
              ) : (
                <>
                  <div className="grid gap-3 md:grid-cols-3">
                    <KpiCard title={t('marketing_automation.predictive.highChurn', 'High churn risk')} value={predictive?.highChurn ?? 0} />
                    <KpiCard title={t('marketing_automation.predictive.ltv', 'Projected 12-month LTV')} value={predictive?.atRiskLtv ?? 0} />
                    <KpiCard title={t('marketing_automation.predictive.nextOrder', 'Expected orders in 14 days')} value={predictive?.nextOrder14d ?? 0} />
                  </div>
                  <BarChart
                    data={Object.entries(predictive?.ltvTiers ?? {}).map(([tier, count]) => ({ tier, count }))}
                    index="tier"
                    categories={['count']}
                    categoryLabels={{ count: t('marketing_automation.predictive.contacts', 'Contacts') }}
                  />
                  <div className="flex gap-2">
                    <Button onClick={() => { void createSegment(t('marketing_automation.predictive.highChurnSegment', 'High churn risk')) }}>{t('marketing_automation.predictive.createHighChurn', 'Create high-churn segment')}</Button>
                    <Button variant="outline" onClick={() => { void createSegment(t('marketing_automation.predictive.replenishment', 'Replenishment')) }}>{t('marketing_automation.predictive.createReplenishment', 'Create replenishment segment')}</Button>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-border">
                    <table className="w-full text-sm">
                      <thead>
                        <tr>
                          <th className="p-2 text-left">{t('marketing_automation.predictive.atRisk', 'At-risk contacts')}</th>
                          <th className="p-2 text-left">{t('marketing_automation.predictive.why', 'Why?')}</th>
                          <th className="p-2 text-left">{t('marketing_automation.predictive.ltv', 'Projected 12-month LTV')}</th>
                          <th className="p-2" />
                        </tr>
                      </thead>
                      <tbody>
                        {(predictive?.contacts ?? []).map((row) => (
                          <tr key={row.subjectEntityId} className="border-t border-border">
                            <td className="p-2">{row.churnRisk}</td>
                            <td className="p-2">
                              <ul className="list-disc pl-4">
                                {(row.why ?? []).map((reason) => <li key={reason}>{reason}</li>)}
                              </ul>
                            </td>
                            <td className="p-2">{row.projectedLtv ?? '—'}</td>
                            <td className="p-2">
                              <Button size="sm" variant="outline" onClick={() => { void createWinBackDraft(row.subjectEntityId) }}>
                                {t('marketing_automation.predictive.winBackDraft', 'Win-back draft')}
                              </Button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          ) : null}
          {tab === 'sto' && !loading ? (
            <div className="mt-4 space-y-3">
              <p className="text-sm">{sto?.explanation?.explanation}</p>
              <p className="text-sm">{t('marketing_automation.sto.mpp_filtered_count', 'Apple MPP opens filtered')}: {sto?.filteredMppOpens ?? sto?.explanation?.filteredMppOpens ?? 0}</p>
              <div className="overflow-x-auto">
                <div className="inline-grid min-w-[720px] gap-0.5" style={{ gridTemplateColumns: '3rem repeat(24, minmax(1.4rem, 1fr))' }}>
                  <div />
                  {Array.from({ length: 24 }, (_, hour) => (
                    <div key={`h-${hour}`} className="text-center text-[10px] text-muted-foreground">{String(hour).padStart(2, '0')}</div>
                  ))}
                  {days.map((label, index) => (
                    <React.Fragment key={label}>
                      <div className="pr-1 text-right text-xs text-muted-foreground">{label}</div>
                      {Array.from({ length: 24 }, (_, hour) => {
                        const count = cellCount(index, hour)
                        const intensity = count / heatMax
                        return (
                          <Tooltip key={`${label}-${hour}`}>
                            <TooltipTrigger asChild>
                              <button
                                type="button"
                                className="h-5 rounded-sm"
                                style={{ backgroundColor: `rgba(67, 56, 202, ${0.12 + intensity * 0.88})` }}
                                aria-label={`${label} ${String(hour).padStart(2, '0')}:00 · ${count}`}
                              />
                            </TooltipTrigger>
                            <TooltipContent>{label} {String(hour).padStart(2, '0')}:00 · {count}</TooltipContent>
                          </Tooltip>
                        )
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <span>{t('marketing_automation.sto.legendLow', 'Fewer engagements')}</span>
                <span className="h-3 w-16 rounded-sm" style={{ background: 'linear-gradient(90deg, rgba(67,56,202,0.12), rgba(67,56,202,1))' }} />
                <span>{t('marketing_automation.sto.legendHigh', 'More engagements')}</span>
              </div>
            </div>
          ) : null}
        </TooltipProvider>
      </PageBody>
    </Page>
  )
}
