"use client"

import * as React from 'react'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { Label } from '@open-mercato/ui/primitives/label'
import { SwitchField } from '@open-mercato/ui/primitives/switch-field'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@open-mercato/ui/primitives/select'
import { Spinner } from '@open-mercato/ui/primitives/spinner'
import { HintText } from '@open-mercato/ui/primitives/hint-text'
import { apiCall } from '@open-mercato/ui/backend/utils/apiCall'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { ACQUISITION_TABS, MarketingSubNav } from '../../../../components/MarketingSubNav'
import { useMarketingMutation } from '../../../../components/useMarketingMutation'

type Quiz = {
  id: string
  title: string
  slug: string
  status: string
  captureMode: string
  overwritePolicy: string
  crmEntity: string
  fieldMappings: Array<Record<string, unknown>>
  recommendationRules: Array<Record<string, unknown>>
  displayConfig: Record<string, unknown>
  embedSnippet: string
}

type Field = { key: string; label: string; kind: string }

export default function QuizEditorPage({ params }: { params: { id: string } }) {
  const t = useT()
  const runMutation = useMarketingMutation('quizzes', params.id)
  const [quiz, setQuiz] = React.useState<Quiz | null>(null)
  const [fields, setFields] = React.useState<Field[]>([])
  const [step, setStep] = React.useState(1)

  React.useEffect(() => {
    void apiCall<Quiz>(`/api/marketing_automation/quizzes/${params.id}`).then((result) => {
      if (result.ok && result.result) setQuiz(result.result)
    })
    void apiCall<{ fields: Field[] }>('/api/marketing_automation/crm-fields').then((result) => {
      if (result.ok && result.result) setFields(result.result.fields)
    })
  }, [params.id])

  if (!quiz) return <Page><PageBody><Spinner /></PageBody></Page>

  const save = async (status?: string) => {
    await runMutation(() => apiCall(`/api/marketing_automation/quizzes/${quiz.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...quiz, status: status ?? quiz.status }),
    }))
  }

  return (
    <Page>
      <PageBody>
        <MarketingSubNav items={ACQUISITION_TABS} />
        <div className="mb-4 flex flex-wrap gap-2">
          {[1, 2, 3, 4].map((n) => (
            <Button key={n} variant={step === n ? 'default' : 'outline'} onClick={() => setStep(n)}>
              {t(`marketing_automation.v08.quiz.step.${n}`, `Step ${n}`)}
            </Button>
          ))}
        </div>
        {step === 1 ? (
          <div className="space-y-3">
            <Label>{t('marketing_automation.v08.quiz.title', 'Quiz title')}</Label>
            <Input value={quiz.title} onChange={(event) => setQuiz({ ...quiz, title: event.target.value })} />
            <SwitchField
              label={t('marketing_automation.v08.quiz.captureOptional', 'Allow skipping email and still show results')}
              checked={quiz.captureMode === 'optional'}
              onCheckedChange={(checked) => setQuiz({ ...quiz, captureMode: checked ? 'optional' : 'required' })}
            />
            <HintText>{t('marketing_automation.v08.quiz.anonymousHint', 'Anonymous results never create an empty CRM contact.')}</HintText>
          </div>
        ) : null}
        {step === 2 ? (
          <div className="space-y-3">
            <Label>{t('marketing_automation.v08.quiz.crmField', 'CRM custom field')}</Label>
            {fields.length === 0 ? (
              <HintText>{t('marketing_automation.v08.quiz.noCrmFields', 'No CRM custom fields yet. Answers stay on the quiz session until fields exist.')}</HintText>
            ) : (
              <Select
                value={String(quiz.fieldMappings[0]?.customFieldKey ?? '')}
                onValueChange={(value) => {
                  const field = fields.find((item) => item.key === value)
                  setQuiz({
                    ...quiz,
                    fieldMappings: [{ questionKey: 'q1', questionKind: 'single', customFieldKey: value, customFieldKind: field?.kind ?? 'text' }],
                  })
                }}
              >
                <SelectTrigger><SelectValue placeholder={t('marketing_automation.v08.quiz.pickField', 'Choose a field')} /></SelectTrigger>
                <SelectContent>
                  {fields.map((field) => <SelectItem key={field.key} value={field.key}>{field.label} ({field.kind})</SelectItem>)}
                </SelectContent>
              </Select>
            )}
            <Select value={quiz.overwritePolicy} onValueChange={(value) => setQuiz({ ...quiz, overwritePolicy: value })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="fill_empty">{t('marketing_automation.v08.quiz.overwritePolicy.fillEmpty', 'Fill empty fields only')}</SelectItem>
                <SelectItem value="always">{t('marketing_automation.v08.quiz.overwritePolicy.always', 'Always update')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        ) : null}
        {step === 3 ? (
          <div className="space-y-3">
            <Label>{t('marketing_automation.v08.quiz.sku', 'Recommended SKU')}</Label>
            <Input
              value={String((quiz.recommendationRules[0]?.skus as string[] | undefined)?.[0] ?? '')}
              onChange={(event) => setQuiz({
                ...quiz,
                recommendationRules: [{ id: '1', priority: 1, questionKey: 'q1', operator: 'eq', value: 'yes', skus: [event.target.value] }],
              })}
            />
            <HintText>{t('marketing_automation.v08.quiz.wmsLiveFilter', 'Out-of-stock products are hidden with a live warehouse check.')}</HintText>
          </div>
        ) : null}
        {step === 4 ? (
          <div className="space-y-3">
            <HintText>{t('marketing_automation.v08.quiz.embedHint', 'Copy the embed snippet to show a popup or slide-in on the storefront.')}</HintText>
            <Input readOnly value={quiz.embedSnippet} />
            <SwitchField
              label={t('marketing_automation.v08.quiz.hideCheckout', 'Hide on checkout and cart')}
              checked={quiz.displayConfig.hideCheckout !== false}
              onCheckedChange={(checked) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, hideCheckout: checked, hideCart: checked } })}
            />
          </div>
        ) : null}
        <div className="mt-4 flex gap-2">
          <Button variant="outline" onClick={() => { void save('draft') }}>{t('marketing_automation.v08.quiz.saveDraft', 'Save draft')}</Button>
          <Button onClick={() => { void save('published') }}>{t('marketing_automation.v08.quiz.publish', 'Publish quiz')}</Button>
        </div>
      </PageBody>
    </Page>
  )
}
