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
import { StatusBadge } from '@open-mercato/ui/primitives/status-badge'
import { StepIndicator } from '@open-mercato/ui/primitives/step-indicator'
import { CounterInput } from '@open-mercato/ui/primitives/counter-input'
import { apiCall } from '@open-mercato/ui/backend/utils/apiCall'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { ACQUISITION_TABS, MarketingSubNav } from '../../../../components/MarketingSubNav'
import { useMarketingMutation } from '../../../../components/useMarketingMutation'
import { ProductCombobox } from '../../../../components/email/ProductCombobox'

type Question = {
  key: string
  prompt: string
  kind: 'single' | 'multi' | 'text' | 'number' | 'boolean' | 'scale'
  options: Array<{ value: string; label: string }>
}

type Mapping = {
  questionKey: string
  questionKind: string
  customFieldKey: string
  customFieldKind: string
}

type RuleProduct = { id: string; title: string; sku: string; quantity?: number | null; available?: boolean }

type Rule = {
  id: string
  priority: number
  questionKey: string
  operator: 'eq' | 'contains'
  value: string
  skus: string[]
  products?: RuleProduct[]
  headline?: string
}

type DisplayConfig = {
  delaySeconds?: number
  scrollPercent?: number
  exitIntent?: boolean
  capDays?: number
  hideCheckout?: boolean
  hideCart?: boolean
  hideLoggedInMapped?: boolean
  pathRules?: Array<{ mode: 'contains' | 'starts' | 'exclude'; value: string }>
  questions?: Question[]
  doubleOptInEnabled?: boolean
}

type Quiz = {
  id: string
  title: string
  slug: string
  status: string
  presentation: string
  captureMode: string
  overwritePolicy: string
  crmEntity: string
  fieldMappings: Mapping[]
  recommendationRules: Rule[]
  displayConfig: DisplayConfig
  embedSnippet: string
  previewUrl?: string
  formId?: string | null
  questions?: Question[]
}

type Field = { key: string; label: string; kind: string }
type FormRow = { id: string; title: string; doubleOptInEnabled: boolean }

function questionsOf(quiz: Quiz): Question[] {
  return quiz.displayConfig.questions?.length ? quiz.displayConfig.questions : (quiz.questions ?? [])
}

export default function QuizEditorPage({ params }: { params: { id: string } }) {
  const t = useT()
  const runMutation = useMarketingMutation('quizzes', params.id)
  const [quiz, setQuiz] = React.useState<Quiz | null>(null)
  const [fields, setFields] = React.useState<Field[]>([])
  const [forms, setForms] = React.useState<FormRow[]>([])
  const [step, setStep] = React.useState(1)

  React.useEffect(() => {
    void apiCall<Quiz>(`/api/marketing_automation/quizzes/${params.id}`).then((result) => {
      if (result.ok && result.result) {
        const next = result.result
        const questions = next.displayConfig?.questions?.length ? next.displayConfig.questions : (next.questions ?? [])
        setQuiz({ ...next, displayConfig: { ...next.displayConfig, questions } })
      }
    })
    void apiCall<{ items: FormRow[] }>('/api/marketing_automation/forms').then((result) => {
      if (result.ok && result.result) setForms(result.result.items)
    })
  }, [params.id])

  React.useEffect(() => {
    if (!quiz) return
    void apiCall<{ fields: Field[] }>(`/api/marketing_automation/crm-fields?entityId=${encodeURIComponent(quiz.crmEntity)}`).then((result) => {
      if (result.ok && result.result) setFields(result.result.fields)
    })
  }, [quiz?.crmEntity])

  if (!quiz) return <Page><PageBody><Spinner /></PageBody></Page>

  const questions = questionsOf(quiz)
  const setQuestions = (next: Question[]) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, questions: next }, questions: next })

  const save = async (status?: string) => {
    await runMutation(() => apiCall(`/api/marketing_automation/quizzes/${quiz.id}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        ...quiz,
        status: status ?? quiz.status,
        fieldMappings: quiz.fieldMappings,
        recommendationRules: quiz.recommendationRules,
        displayConfig: { ...quiz.displayConfig, questions },
        formId: quiz.formId ?? null,
      }),
    }))
    if (quiz.formId && quiz.displayConfig.doubleOptInEnabled !== undefined) {
      await runMutation(() => apiCall(`/api/marketing_automation/forms/${quiz.formId}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ doubleOptInEnabled: quiz.displayConfig.doubleOptInEnabled }),
      }))
    }
  }

  const steps = [1, 2, 3, 4].map((n) => ({
    id: String(n),
    label: t(`marketing_automation.v08.quiz.step.${n}`, `Step ${n}`),
    status: (n < step ? 'complete' : n === step ? 'current' : 'pending') as 'complete' | 'current' | 'pending',
  }))

  return (
    <Page>
      <PageBody>
        <MarketingSubNav items={ACQUISITION_TABS} />
        <div className="mb-4">
          <StepIndicator
            steps={steps}
            clickableStatuses={['complete', 'current', 'pending']}
            onStepClick={(id) => setStep(Number(id))}
          />
        </div>
        {step === 1 ? (
          <div className="space-y-3">
            <Label>{t('marketing_automation.v08.quiz.title', 'Quiz title')}</Label>
            <Input value={quiz.title} onChange={(event) => setQuiz({ ...quiz, title: event.target.value })} />
            <Label>{t('marketing_automation.v08.quiz.formPicker', 'Linked capture form')}</Label>
            <Select
              value={quiz.formId ?? ''}
              onValueChange={(value) => {
                const form = forms.find((item) => item.id === value)
                setQuiz({
                  ...quiz,
                  formId: value,
                  displayConfig: { ...quiz.displayConfig, doubleOptInEnabled: form?.doubleOptInEnabled ?? true },
                })
              }}
            >
              <SelectTrigger><SelectValue placeholder={t('marketing_automation.v08.quiz.formPicker', 'Linked capture form')} /></SelectTrigger>
              <SelectContent>
                {forms.map((form) => <SelectItem key={form.id} value={form.id}>{form.title}</SelectItem>)}
              </SelectContent>
            </Select>
            <SwitchField
              label={t('marketing_automation.v08.quiz.doi', 'Require double opt-in before writing CRM fields')}
              checked={quiz.displayConfig.doubleOptInEnabled !== false}
              onCheckedChange={(checked) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, doubleOptInEnabled: checked === true } })}
            />
            <SwitchField
              label={t('marketing_automation.v08.quiz.captureOptional', 'Allow skipping email and still show results')}
              checked={quiz.captureMode === 'optional'}
              onCheckedChange={(checked) => setQuiz({ ...quiz, captureMode: checked ? 'optional' : 'required' })}
            />
            <HintText>{t('marketing_automation.v08.quiz.anonymousHint', 'Anonymous results never create an empty CRM contact.')}</HintText>
            {questions.map((question, index) => (
              <div key={question.key} className="space-y-2 rounded-md border p-3">
                <Label>{t('marketing_automation.v08.quiz.questionPrompt', 'Question')}</Label>
                <Input
                  value={question.prompt}
                  onChange={(event) => {
                    const next = questions.map((item, itemIndex) => itemIndex === index ? { ...item, prompt: event.target.value } : item)
                    setQuestions(next)
                  }}
                />
                <Select
                  value={question.kind}
                  onValueChange={(value) => {
                    const next = questions.map((item, itemIndex) => itemIndex === index ? { ...item, kind: value as Question['kind'] } : item)
                    setQuestions(next)
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="single">{t('marketing_automation.v08.quiz.kind.single', 'Single choice')}</SelectItem>
                    <SelectItem value="multi">{t('marketing_automation.v08.quiz.kind.multi', 'Multiple choice')}</SelectItem>
                    <SelectItem value="text">{t('marketing_automation.v08.quiz.kind.text', 'Short text')}</SelectItem>
                  </SelectContent>
                </Select>
                {question.kind !== 'text' ? question.options.map((option, optionIndex) => (
                  <div key={`${question.key}-${optionIndex}`} className="flex gap-2">
                    <Input
                      value={option.label}
                      onChange={(event) => {
                        const next = questions.map((item, itemIndex) => {
                          if (itemIndex !== index) return item
                          const options = item.options.map((entry, entryIndex) => entryIndex === optionIndex
                            ? { ...entry, label: event.target.value, value: event.target.value.toLowerCase().replace(/\s+/g, '_') }
                            : entry)
                          return { ...item, options }
                        })
                        setQuestions(next)
                      }}
                    />
                    <Button
                      variant="outline"
                      onClick={() => {
                        const next = questions.map((item, itemIndex) => itemIndex === index
                          ? { ...item, options: item.options.filter((_, entryIndex) => entryIndex !== optionIndex) }
                          : item)
                        setQuestions(next)
                      }}
                    >
                      {t('marketing_automation.v08.quiz.deleteOption', 'Remove option')}
                    </Button>
                  </div>
                )) : null}
                {question.kind !== 'text' ? (
                  <Button
                    variant="outline"
                    onClick={() => {
                      const next = questions.map((item, itemIndex) => itemIndex === index
                        ? { ...item, options: [...item.options, { value: `option_${item.options.length + 1}`, label: '' }] }
                        : item)
                      setQuestions(next)
                    }}
                  >
                    {t('marketing_automation.v08.quiz.addOption', 'Add option')}
                  </Button>
                ) : null}
                <Button variant="outline" onClick={() => setQuestions(questions.filter((_, itemIndex) => itemIndex !== index))}>
                  {t('marketing_automation.v08.quiz.deleteQuestion', 'Delete question')}
                </Button>
              </div>
            ))}
            <Button
              variant="outline"
              onClick={() => setQuestions([...questions, {
                key: `q${questions.length + 1}`,
                prompt: '',
                kind: 'single',
                options: [{ value: 'option_1', label: '' }],
              }])}
            >
              {t('marketing_automation.v08.quiz.addQuestion', 'Add question')}
            </Button>
          </div>
        ) : null}
        {step === 2 ? (
          <div className="space-y-3">
            <Label>{t('marketing_automation.v08.quiz.crmEntity', 'CRM record')}</Label>
            <Select value={quiz.crmEntity} onValueChange={(value) => setQuiz({ ...quiz, crmEntity: value })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="customers:person">{t('marketing_automation.v08.quiz.crmPerson', 'Person')}</SelectItem>
                <SelectItem value="customers:company">{t('marketing_automation.v08.quiz.crmCompany', 'Company')}</SelectItem>
              </SelectContent>
            </Select>
            {fields.length === 0 ? (
              <HintText>{t('marketing_automation.v08.quiz.noCrmFields', 'No CRM custom fields yet. Answers stay on the quiz session until fields exist.')}</HintText>
            ) : questions.map((question) => {
              const mapping = quiz.fieldMappings.find((item) => item.questionKey === question.key)
              return (
                <div key={question.key} className="space-y-2 rounded-md border p-3">
                  <div className="font-medium">{question.prompt || t('marketing_automation.v08.quiz.questionPrompt', 'Question')}</div>
                  <Select
                    value={mapping?.customFieldKey ?? ''}
                    onValueChange={(value) => {
                      const field = fields.find((item) => item.key === value)
                      const next = quiz.fieldMappings.filter((item) => item.questionKey !== question.key)
                      next.push({
                        questionKey: question.key,
                        questionKind: question.kind,
                        customFieldKey: value,
                        customFieldKind: field?.kind ?? 'text',
                      })
                      setQuiz({ ...quiz, fieldMappings: next })
                    }}
                  >
                    <SelectTrigger><SelectValue placeholder={t('marketing_automation.v08.quiz.pickField', 'Choose a field')} /></SelectTrigger>
                    <SelectContent>
                      {fields.map((field) => <SelectItem key={field.key} value={field.key}>{field.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              )
            })}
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
            {(quiz.recommendationRules.length ? quiz.recommendationRules : [{
              id: '1', priority: 1, questionKey: questions[0]?.key ?? 'preference', operator: 'eq' as const, value: questions[0]?.options[0]?.value ?? '', skus: [], products: [],
            }]).map((rule, ruleIndex) => {
              const question = questions.find((item) => item.key === rule.questionKey) ?? questions[0]
              return (
                <div key={rule.id} className="space-y-2 rounded-md border p-3">
                  <Label>{t('marketing_automation.v08.quiz.ruleIf', 'If the answer is')}</Label>
                  <Select
                    value={rule.questionKey}
                    onValueChange={(value) => {
                      const next = [...(quiz.recommendationRules.length ? quiz.recommendationRules : [rule])]
                      next[ruleIndex] = { ...rule, questionKey: value }
                      setQuiz({ ...quiz, recommendationRules: next })
                    }}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {questions.map((item) => <SelectItem key={item.key} value={item.key}>{item.prompt || item.key}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Select
                    value={rule.value}
                    onValueChange={(value) => {
                      const next = [...(quiz.recommendationRules.length ? quiz.recommendationRules : [rule])]
                      next[ruleIndex] = { ...rule, value }
                      setQuiz({ ...quiz, recommendationRules: next })
                    }}
                  >
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(question?.options ?? []).map((option) => <SelectItem key={option.value} value={option.value}>{option.label || option.value}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <ProductCombobox
                    onPick={(product) => {
                      const current = quiz.recommendationRules.length ? quiz.recommendationRules : [rule]
                      const next = current.map((item, index) => {
                        if (index !== ruleIndex) return item
                        const products = [...(item.products ?? []), { id: product.id, title: product.title, sku: product.sku }]
                        return { ...item, products, skus: products.map((entry) => entry.id) }
                      })
                      setQuiz({ ...quiz, recommendationRules: next })
                      void apiCall<{ available: boolean; quantity: number | null; label: string }>(
                        `/api/marketing_automation/quizzes/${quiz.id}/availability?productId=${encodeURIComponent(product.id)}`,
                      ).then((result) => {
                        if (!result.ok || !result.result) return
                        setQuiz((currentQuiz) => {
                          if (!currentQuiz) return currentQuiz
                          return {
                            ...currentQuiz,
                            recommendationRules: currentQuiz.recommendationRules.map((item) => ({
                              ...item,
                              products: (item.products ?? []).map((entry) => entry.id === product.id
                                ? { ...entry, available: result.result!.available, quantity: result.result!.quantity }
                                : entry),
                            })),
                          }
                        })
                      })
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    {(rule.products ?? rule.skus.map((sku) => ({ id: sku, title: sku, sku, available: true, quantity: null }))).map((product) => (
                      <StatusBadge key={product.id} variant={product.available === false ? 'error' : 'success'}>
                        {product.title}
                        {product.quantity != null
                          ? ` · ${t('marketing_automation.v08.quiz.stockAvailable', 'Available')}: ${product.quantity}`
                          : product.available === false
                            ? ` · ${t('marketing_automation.v08.quiz.stockOut', 'Out of stock')}`
                            : ''}
                      </StatusBadge>
                    ))}
                  </div>
                </div>
              )
            })}
            <Button
              variant="outline"
              onClick={() => setQuiz({
                ...quiz,
                recommendationRules: [...quiz.recommendationRules, {
                  id: String(quiz.recommendationRules.length + 1),
                  priority: quiz.recommendationRules.length + 1,
                  questionKey: questions[0]?.key ?? 'preference',
                  operator: 'eq',
                  value: questions[0]?.options[0]?.value ?? '',
                  skus: [],
                  products: [],
                }],
              })}
            >
              {t('marketing_automation.v08.quiz.addRule', 'Add recommendation rule')}
            </Button>
            <HintText>{t('marketing_automation.v08.quiz.wmsLiveFilter', 'Out-of-stock products are hidden with a live warehouse check.')}</HintText>
          </div>
        ) : null}
        {step === 4 ? (
          <div className="space-y-3">
            <Label>{t('marketing_automation.v08.quiz.presentation', 'Presentation')}</Label>
            <Select value={quiz.presentation} onValueChange={(value) => setQuiz({ ...quiz, presentation: value })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="popup">{t('marketing_automation.v08.quiz.mode.popup', 'Popup')}</SelectItem>
                <SelectItem value="slide_in">{t('marketing_automation.v08.quiz.mode.slideIn', 'Slide-in')}</SelectItem>
                <SelectItem value="inline">{t('marketing_automation.v08.quiz.mode.inline', 'Inline')}</SelectItem>
                <SelectItem value="lp">{t('marketing_automation.v08.quiz.mode.lp', 'Hosted page')}</SelectItem>
              </SelectContent>
            </Select>
            <Label>{t('marketing_automation.v08.quiz.delay', 'Delay before showing (seconds)')}</Label>
            <CounterInput
              min={0}
              max={120}
              value={quiz.displayConfig.delaySeconds ?? 8}
              onChange={(value) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, delaySeconds: value ?? 0 } })}
            />
            <Label>{t('marketing_automation.v08.quiz.scroll', 'Show after scroll percent')}</Label>
            <CounterInput
              min={0}
              max={100}
              value={quiz.displayConfig.scrollPercent ?? 45}
              onChange={(value) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, scrollPercent: value ?? 0 } })}
            />
            <SwitchField
              label={t('marketing_automation.v08.quiz.exitIntent', 'Show on exit intent')}
              checked={quiz.displayConfig.exitIntent !== false}
              onCheckedChange={(checked) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, exitIntent: checked === true } })}
            />
            <Label>{t('marketing_automation.v08.quiz.capDays', 'Do not show again for (days)')}</Label>
            <CounterInput
              min={0}
              max={365}
              value={quiz.displayConfig.capDays ?? 14}
              onChange={(value) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, capDays: value ?? 0 } })}
            />
            <SwitchField
              label={t('marketing_automation.v08.quiz.hideCheckout', 'Hide on checkout and cart')}
              checked={quiz.displayConfig.hideCheckout !== false}
              onCheckedChange={(checked) => setQuiz({ ...quiz, displayConfig: { ...quiz.displayConfig, hideCheckout: checked, hideCart: checked } })}
            />
            <HintText>{t('marketing_automation.v08.quiz.embedHint', 'Copy the embed snippet to show a popup or slide-in on the storefront.')}</HintText>
            <Input readOnly value={quiz.embedSnippet} />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={() => { void navigator.clipboard.writeText(quiz.embedSnippet) }}
              >
                {t('marketing_automation.v08.quiz.copyEmbed', 'Copy embed code')}
              </Button>
              <Button variant="outline" asChild>
                <a href={quiz.previewUrl ?? `/api/marketing_automation/public/quizzes/${encodeURIComponent(quiz.slug)}/view`} target="_blank" rel="noreferrer">
                  {t('marketing_automation.v08.quiz.openPreview', 'Open live preview')}
                </a>
              </Button>
            </div>
            <iframe
              title={quiz.title}
              src={quiz.previewUrl ?? `/api/marketing_automation/public/quizzes/${encodeURIComponent(quiz.slug)}/view`}
              className="h-[420px] w-full rounded-md border"
            />
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" disabled={step === 1} onClick={() => setStep(Math.max(1, step - 1))}>
            {t('marketing_automation.v08.quiz.back', 'Back')}
          </Button>
          {step < 4 ? (
            <Button onClick={() => setStep(Math.min(4, step + 1))}>
              {t('marketing_automation.v08.quiz.next', 'Next')}
            </Button>
          ) : null}
          <Button variant="outline" onClick={() => { void save('draft') }}>{t('marketing_automation.v08.quiz.saveDraft', 'Save draft')}</Button>
          <Button onClick={() => { void save('published') }}>{t('marketing_automation.v08.quiz.publish', 'Publish quiz')}</Button>
        </div>
      </PageBody>
    </Page>
  )
}
