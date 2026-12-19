"use client"

import * as React from 'react'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { Alert, AlertDescription } from '@open-mercato/ui/primitives/alert'
import { CheckboxField } from '@open-mercato/ui/primitives/checkbox-field'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { apiCall } from '@open-mercato/ui/backend/utils/apiCall'

type Question = {
  key: string
  prompt: string
  kind: string
  options: Array<{ value: string; label: string }>
}

type QuizView = {
  title: string
  slug: string
  captureMode: string
  questions: Question[]
  orgSlug: string | null
}

type Product = { title: string; sku: string }

export default function PublicQuizPage({ params }: { params: { orgSlug: string; slug: string } }) {
  const t = useT()
  const [quiz, setQuiz] = React.useState<QuizView | null>(null)
  const [answers, setAnswers] = React.useState<Record<string, string | string[]>>({})
  const [email, setEmail] = React.useState('')
  const [consent, setConsent] = React.useState(false)
  const [products, setProducts] = React.useState<Product[] | null>(null)
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    void apiCall<QuizView>(`/api/marketing_automation/public/quizzes/${encodeURIComponent(params.slug)}?org=${encodeURIComponent(params.orgSlug)}`)
      .then((result) => {
        if (result.ok && result.result) setQuiz(result.result)
        else setError(t('marketing_automation.v08.quiz.public.unavailable', 'This quiz is not available right now.'))
      })
  }, [params.orgSlug, params.slug, t])

  const submit = async (skipCapture: boolean) => {
    if (submitting) return
    setSubmitting(true)
    setError(null)
    const result = await apiCall<{ recommendations?: { products?: Product[]; skus?: string[] } }>(
      `/api/marketing_automation/public/quizzes/${encodeURIComponent(params.slug)}/complete`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          answers,
          email: skipCapture ? undefined : email || undefined,
          consent: skipCapture ? false : consent,
          orgSlug: params.orgSlug,
        }),
      },
    )
    if (!result.ok) {
      setError(t('marketing_automation.v08.quiz.public.unavailable', 'This quiz is not available right now.'))
      setSubmitting(false)
      return
    }
    setProducts(result.result?.recommendations?.products ?? [])
    setSubmitting(false)
  }

  if (products) {
    return (
      <div className="mx-auto max-w-md space-y-3 p-6">
        <h1 className="text-xl font-semibold">{t('marketing_automation.v08.quiz.public.recommendations', 'Recommended products')}</h1>
        {products.length === 0 ? (
          <p>{t('marketing_automation.v08.quiz.public.noMatch', 'No in-stock recommendation matched these answers.')}</p>
        ) : (
          <ul className="space-y-2">
            {products.map((product) => <li key={product.sku}>{product.title}</li>)}
          </ul>
        )}
      </div>
    )
  }

  if (!quiz) {
    return <p className="p-6">{error || t('marketing_automation.v08.quiz.public.loading', 'Loading the quiz…')}</p>
  }

  return (
    <form
      className="mx-auto max-w-md space-y-4 p-6"
      onSubmit={(event) => {
        event.preventDefault()
        void submit(false)
      }}
    >
      <h1 className="text-xl font-semibold">{quiz.title}</h1>
      {quiz.questions.map((question) => (
        <fieldset key={question.key} className="space-y-2">
          <legend className="font-medium">{question.prompt}</legend>
          {question.kind === 'text' ? (
            <Input
              value={String(answers[question.key] ?? '')}
              onChange={(event) => setAnswers({ ...answers, [question.key]: event.target.value })}
            />
          ) : question.options.map((option) => (
            <label key={option.value} className="flex items-center gap-2 text-sm">
              <input
                type={question.kind === 'multi' ? 'checkbox' : 'radio'}
                name={question.key}
                checked={question.kind === 'multi'
                  ? Array.isArray(answers[question.key]) && (answers[question.key] as string[]).includes(option.value)
                  : answers[question.key] === option.value}
                onChange={() => {
                  if (question.kind === 'multi') {
                    const current = Array.isArray(answers[question.key]) ? answers[question.key] as string[] : []
                    const next = current.includes(option.value)
                      ? current.filter((item) => item !== option.value)
                      : [...current, option.value]
                    setAnswers({ ...answers, [question.key]: next })
                  } else {
                    setAnswers({ ...answers, [question.key]: option.value })
                  }
                }}
              />
              {option.label}
            </label>
          ))}
        </fieldset>
      ))}
      {quiz.captureMode !== 'optional' || email || consent ? (
        <>
          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t('marketing_automation.v08.quiz.public.email', 'Email')}
          />
          <CheckboxField
            id="quiz-consent"
            label={t('marketing_automation.v08.quiz.public.consent', 'I agree to receive email.')}
            checked={consent}
            onCheckedChange={(checked) => setConsent(checked === true)}
          />
        </>
      ) : (
        <>
          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder={t('marketing_automation.v08.quiz.public.email', 'Email')}
          />
          <CheckboxField
            id="quiz-consent"
            label={t('marketing_automation.v08.quiz.public.consent', 'I agree to receive email.')}
            checked={consent}
            onCheckedChange={(checked) => setConsent(checked === true)}
          />
        </>
      )}
      {error ? <Alert status="error"><AlertDescription>{error}</AlertDescription></Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={submitting}>{t('marketing_automation.v08.quiz.public.submit', 'See recommendations')}</Button>
        {quiz.captureMode === 'optional' ? (
          <Button type="button" variant="outline" disabled={submitting} onClick={() => { void submit(true) }}>
            {t('marketing_automation.v08.quiz.public.skip', 'Skip and see results')}
          </Button>
        ) : null}
      </div>
    </form>
  )
}
