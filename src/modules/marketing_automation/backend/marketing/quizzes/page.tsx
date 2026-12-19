"use client"

import * as React from 'react'
import Link from 'next/link'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { Label } from '@open-mercato/ui/primitives/label'
import { EmptyState } from '@open-mercato/ui/primitives/empty-state'
import { Spinner } from '@open-mercato/ui/primitives/spinner'
import { StatusBadge } from '@open-mercato/ui/primitives/status-badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@open-mercato/ui/primitives/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@open-mercato/ui/primitives/table'
import { apiCall } from '@open-mercato/ui/backend/utils/apiCall'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { ACQUISITION_TABS, MarketingSubNav } from '../../../components/MarketingSubNav'
import { BrandSwitcher } from '../../../components/BrandSwitcher'
import { useMarketingMutation } from '../../../components/useMarketingMutation'

type Row = {
  id: string
  title: string
  slug: string
  status: string
  presentation: string
  responses: number
  conversions: number
  conversionRate: number
}

const TEMPLATES = [
  { key: 'product_finder', titleKey: 'marketing_automation.v08.quiz.template.productFinder', fallback: 'Find the right product' },
  { key: 'b2b_preferences', titleKey: 'marketing_automation.v08.quiz.template.b2b', fallback: 'B2B preference survey' },
  { key: 'needs_diagnosis', titleKey: 'marketing_automation.v08.quiz.template.needs', fallback: 'Needs diagnosis' },
  { key: 'blank', titleKey: 'marketing_automation.v08.quiz.template.blank', fallback: 'Blank quiz' },
] as const

export default function QuizzesPage() {
  const t = useT()
  const runMutation = useMarketingMutation('quizzes')
  const [rows, setRows] = React.useState<Row[]>([])
  const [formsAvailable, setFormsAvailable] = React.useState(true)
  const [loading, setLoading] = React.useState(true)
  const [title, setTitle] = React.useState('')
  const [slug, setSlug] = React.useState('')
  const [presentation, setPresentation] = React.useState('popup')
  const [templateKey, setTemplateKey] = React.useState('product_finder')

  const load = React.useCallback(async () => {
    setLoading(true)
    const result = await apiCall<{ items: Row[]; formsAvailable: boolean }>('/api/marketing_automation/quizzes')
    if (result.ok && result.result) {
      setRows(result.result.items)
      setFormsAvailable(result.result.formsAvailable)
    }
    setLoading(false)
  }, [])
  React.useEffect(() => { void load() }, [load])

  const create = async () => {
    if (!title.trim() || !slug.trim()) return
    await runMutation(() => apiCall('/api/marketing_automation/quizzes', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title, slug, presentation, templateKey }),
    }))
    setTitle('')
    setSlug('')
    await load()
  }

  const published = rows.filter((row) => row.status === 'published').length
  const responses = rows.reduce((sum, row) => sum + (row.responses ?? 0), 0)
  const conversions = rows.reduce((sum, row) => sum + (row.conversions ?? 0), 0)

  return (
    <Page>
      <PageBody>
        <BrandSwitcher onChange={() => { void load() }} />
        <MarketingSubNav items={ACQUISITION_TABS} />
        {!formsAvailable ? (
          <EmptyState title={t('marketing_automation.v08.quiz.formsMissing', 'The forms module is required for interactive quizzes.')} />
        ) : null}
        <div className="mb-4 grid gap-2 md:grid-cols-4">
          <div className="rounded-lg border p-3">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.v08.quiz.kpi.total', 'Quizzes')}</div>
            <div className="text-lg font-medium">{rows.length}</div>
          </div>
          <div className="rounded-lg border p-3">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.v08.quiz.kpi.published', 'Published')}</div>
            <div className="text-lg font-medium">{published}</div>
          </div>
          <div className="rounded-lg border p-3">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.v08.quiz.kpi.responses', 'Responses')}</div>
            <div className="text-lg font-medium">{responses}</div>
          </div>
          <div className="rounded-lg border p-3">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.v08.quiz.kpi.conversion', 'Identified completions')}</div>
            <div className="text-lg font-medium">{conversions}</div>
          </div>
        </div>
        <div className="mb-4 flex flex-wrap items-end gap-2">
          <div>
            <Label>{t('marketing_automation.v08.quiz.template', 'Starter template')}</Label>
            <Select
              value={templateKey}
              onValueChange={(value) => {
                setTemplateKey(value)
                const template = TEMPLATES.find((item) => item.key === value)
                if (template && !title) setTitle(t(template.titleKey, template.fallback))
              }}
            >
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {TEMPLATES.map((template) => (
                  <SelectItem key={template.key} value={template.key}>{t(template.titleKey, template.fallback)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t('marketing_automation.v08.quiz.title', 'Quiz title')}</Label>
            <Input value={title} onChange={(event) => setTitle(event.target.value)} />
          </div>
          <div>
            <Label>{t('marketing_automation.v08.quiz.slug', 'Public slug')}</Label>
            <Input value={slug} onChange={(event) => setSlug(event.target.value)} />
          </div>
          <div>
            <Label>{t('marketing_automation.v08.quiz.presentation', 'Presentation')}</Label>
            <Select value={presentation} onValueChange={setPresentation}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="popup">{t('marketing_automation.v08.quiz.mode.popup', 'Popup')}</SelectItem>
                <SelectItem value="slide_in">{t('marketing_automation.v08.quiz.mode.slideIn', 'Slide-in')}</SelectItem>
                <SelectItem value="inline">{t('marketing_automation.v08.quiz.mode.inline', 'Inline')}</SelectItem>
                <SelectItem value="lp">{t('marketing_automation.v08.quiz.mode.lp', 'Hosted page')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button onClick={() => { void create() }}>{t('marketing_automation.v08.quiz.create', 'New quiz')}</Button>
        </div>
        {loading ? <Spinner /> : rows.length === 0 ? (
          <EmptyState title={t('marketing_automation.v08.quiz.empty', 'No quizzes yet. Start from a product finder or a blank quiz.')} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('marketing_automation.v08.quiz.title', 'Quiz title')}</TableHead>
                <TableHead>{t('marketing_automation.v08.quiz.status', 'Status')}</TableHead>
                <TableHead>{t('marketing_automation.v08.quiz.responses', 'Responses')}</TableHead>
                <TableHead>{t('marketing_automation.v08.quiz.conversion', 'Conversion')}</TableHead>
                <TableHead>{t('marketing_automation.v08.quiz.actions', 'Actions')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><Link href={`/backend/marketing/quizzes/${row.id}`}>{row.title}</Link></TableCell>
                  <TableCell><StatusBadge variant="neutral">{t(`marketing_automation.v08.quiz.status.${row.status}`, row.status)}</StatusBadge></TableCell>
                  <TableCell>{row.responses ?? 0}</TableCell>
                  <TableCell>{Math.round((row.conversionRate ?? 0) * 100)}%</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" asChild>
                        <a href={`/api/marketing_automation/public/quizzes/${encodeURIComponent(row.slug)}/view`} target="_blank" rel="noreferrer">
                          {t('marketing_automation.v08.quiz.previewAction', 'Preview')}
                        </a>
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          void navigator.clipboard.writeText(`<script src="/api/marketing_automation/public/quizzes/${encodeURIComponent(row.slug)}/embed.js" async></script>`)
                        }}
                      >
                        {t('marketing_automation.v08.quiz.embed', 'Embed')}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </PageBody>
    </Page>
  )
}
