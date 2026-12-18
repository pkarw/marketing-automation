'use client'

import * as React from 'react'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { Textarea } from '@open-mercato/ui/primitives/textarea'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { COPY_PLACEHOLDERS, interpolate } from '../lib/interpolate'
import { containsUnsubscribeLink } from './validation'
import { PreviewFrame } from './email/PreviewFrame'

function applyBlocks(html: string, blocks: Record<string, string>): string {
  return html.replace(/\{\{\s*block:([a-z0-9][a-z0-9_-]{0,63})\s*\}\}/gi, (_match, key: string) => blocks[key.toLowerCase()] ?? '')
}

export type EmailDraft = {
  subject?: string
  bodyHtml: string
  bodyText?: string
}

export type ContentBlockOption = { key: string; name: string; html?: string }

const VARIABLE_LABELS: Record<string, string> = {
  '{{customer.displayName}}': 'marketing_automation.composer.var.displayName',
  '{{customer.email}}': 'marketing_automation.composer.var.email',
  '{{score.points}}': 'marketing_automation.composer.var.points',
  '{{score.tier}}': 'marketing_automation.composer.var.tier',
  '{{orders.count}}': 'marketing_automation.composer.var.orders',
  '{{orders.totalGross}}': 'marketing_automation.composer.var.spend',
  '{{orders.daysSinceLast}}': 'marketing_automation.composer.var.days',
  '{{unsubscribeUrl}}': 'marketing_automation.composer.var.unsubscribe',
  '{{preferencesUrl}}': 'marketing_automation.composer.var.preferences',
}

/**
 * Split-view HTML editor.
 *
 * The preview is a sandboxed iframe with no permissions, so the HTML the author is typing cannot
 * run a script in the admin app. The same `interpolate` the sender uses fills the preview, so a
 * fallback the author writes is the fallback the recipient will see.
 */
export function EmailComposer({
  value,
  onChange,
  blocks = [],
  showSubject = true,
  onTestSend,
  onDraft,
  serverPreview,
}: {
  value: EmailDraft
  onChange: (next: EmailDraft) => void
  blocks?: ContentBlockOption[]
  showSubject?: boolean
  onTestSend?: () => void
  onDraft?: () => void
  /** HTML from the server render, preferred over the local preview once it arrives. */
  serverPreview?: { subject?: string; html: string } | null
}) {
  const t = useT()
  const bodyRef = React.useRef<HTMLTextAreaElement>(null)
  const subjectRef = React.useRef<HTMLInputElement>(null)
  const lastFocus = React.useRef<'subject' | 'body'>('body')
  const [viewport, setViewport] = React.useState<'desktop' | 'mobile'>('desktop')
  const [withData, setWithData] = React.useState(true)
  const [picker, setPicker] = React.useState(false)

  const demo = withData
    ? {
      customer: { displayName: 'Anna Kowalska', email: 'anna.kowalska@nordicroast.example' },
      score: { points: 640, tier: 'gold' },
      orders: { count: 6, totalGross: '1240.00', daysSinceLast: 14 },
      unsubscribeUrl: 'https://example.com/unsubscribe',
      preferencesUrl: 'https://example.com/nordic/portal/marketing-preferences',
      referral: { code: 'ANNA-15', url: 'https://example.com/r/ANNA-15' },
    }
    : {}

  const blockHtml = Object.fromEntries(blocks.filter((block) => block.html).map((block) => [block.key, block.html as string]))
  const localHtml = interpolate(applyBlocks(value.bodyHtml, blockHtml), demo, 'html')
  const localSubject = interpolate(value.subject ?? '', demo, 'text')
  const previewHtml = serverPreview?.html ?? localHtml
  const previewSubject = serverPreview?.subject ?? localSubject
  const srcDoc = `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:Georgia,serif;margin:0;padding:24px;color:#1c1917}a{color:#1d4ed8}</style></head><body>${previewHtml}</body></html>`

  const insert = (token: string) => {
    const field = lastFocus.current === 'subject' && subjectRef.current ? subjectRef.current : bodyRef.current
    if (!field) {
      onChange({ ...value, bodyHtml: value.bodyHtml + token })
      return
    }
    const start = field.selectionStart ?? field.value.length
    const end = field.selectionEnd ?? start
    const next = field.value.slice(0, start) + token + field.value.slice(end)
    if (field === subjectRef.current) onChange({ ...value, subject: next })
    else onChange({ ...value, bodyHtml: next })
    setPicker(false)
  }

  const missingUnsubscribe = !containsUnsubscribeLink(value.bodyHtml, blockHtml)
  const unknownBlock = [...value.bodyHtml.matchAll(/\{\{\s*block:([a-z0-9][a-z0-9_-]{0,63})\s*\}\}/gi)]
    .some((match) => !blocks.some((block) => block.key.toLowerCase() === match[1].toLowerCase()))

  return (
    <div className="grid h-full min-h-0 gap-4 lg:grid-cols-2">
      <div className="flex min-h-0 flex-col gap-2">
        {showSubject ? (
          <div className="space-y-1">
            <div className="text-xs text-muted-foreground">{t('marketing_automation.composer.subject', 'Subject')}</div>
            <Input
              ref={subjectRef}
              value={value.subject ?? ''}
              onFocus={() => { lastFocus.current = 'subject' }}
              onChange={(event) => onChange({ ...value, subject: event.target.value })}
            />
          </div>
        ) : null}
        <div className="flex flex-wrap gap-1">
          <Button type="button" variant="outline" size="sm" onClick={() => setPicker((open) => !open)}>
            {t('marketing_automation.composer.addVariable', '+ Variable')}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => insert('{{unsubscribeUrl}}')}>
            {t('marketing_automation.composer.unsubscribe', 'Unsubscribe link')}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => insert('{{preferencesUrl}}')}>
            {t('marketing_automation.composer.preferences', 'Preferences link')}
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => insert('{{recommendations}}')}>
            {t('marketing_automation.composer.recommendations', '+ Recommendations')}
          </Button>
          {blocks[0] ? (
            <Button type="button" variant="outline" size="sm" onClick={() => insert(`{{block:${blocks[0].key}}}`)}>
              {t('marketing_automation.composer.block', '+ Content block')}
            </Button>
          ) : null}
          {onDraft ? (
            <Button type="button" variant="outline" size="sm" onClick={onDraft}>
              {t('marketing_automation.composer.ai', 'Write with AI')}
            </Button>
          ) : null}
          {onTestSend ? (
            <Button type="button" variant="outline" size="sm" onClick={onTestSend}>
              {t('marketing_automation.composer.testSend', 'Send a test to me')}
            </Button>
          ) : null}
        </div>
        {picker ? (
          <div className="max-h-48 space-y-1 overflow-auto rounded-md border border-border p-2">
            {COPY_PLACEHOLDERS.map((token) => (
              <div key={token} className="flex items-center justify-between gap-2 text-xs">
                <button type="button" className="truncate text-left text-foreground" onClick={() => insert(token)}>
                  {t(VARIABLE_LABELS[token] ?? token, token)}
                </button>
                <button
                  type="button"
                  className="shrink-0 text-muted-foreground underline"
                  onClick={() => insert(token.replace('}}', ' | default: "…"}}'))}
                >
                  {t('marketing_automation.composer.withFallback', 'With fallback')}
                </button>
              </div>
            ))}
            {blocks.map((block) => (
              <button key={block.key} type="button" className="block text-left text-xs text-foreground" onClick={() => insert(`{{block:${block.key}}}`)}>
                {`{{block:${block.key}}}`}
              </button>
            ))}
          </div>
        ) : null}
        <Textarea
          ref={bodyRef}
          value={value.bodyHtml}
          onFocus={() => { lastFocus.current = 'body' }}
          onChange={(event) => onChange({ ...value, bodyHtml: event.target.value })}
          className="min-h-64 flex-1 font-mono text-xs"
        />
        <div className="text-xs text-muted-foreground">
          {missingUnsubscribe ? t('marketing_automation.validation.missingUnsubscribe', 'Add an unsubscribe link.') : t('marketing_automation.composer.unsubscribeOk', 'Unsubscribe link is present.')}
          {unknownBlock ? ` ${t('marketing_automation.validation.unknownBlock', 'A content block in this message does not exist.')}` : ''}
        </div>
      </div>
      <div className="flex min-h-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant={viewport === 'desktop' ? 'default' : 'outline'} onClick={() => setViewport('desktop')}>
            {t('marketing_automation.composer.desktop', 'Desktop 600px')}
          </Button>
          <Button type="button" size="sm" variant={viewport === 'mobile' ? 'default' : 'outline'} onClick={() => setViewport('mobile')}>
            {t('marketing_automation.composer.mobile', 'Mobile 375px')}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setWithData((current) => !current)}>
            {withData
              ? t('marketing_automation.composer.withData', 'With sample data')
              : t('marketing_automation.composer.withoutData', 'Without data')}
          </Button>
        </div>
        <div className="rounded-md border border-border bg-muted p-3 text-xs text-muted-foreground">
          <div>{t('marketing_automation.composer.from', 'From')}: {t('marketing_automation.composer.fromName', 'Your organization')}</div>
          <div className="text-foreground">{previewSubject || t('marketing_automation.composer.noSubject', 'No subject yet')}</div>
        </div>
        <div className="flex flex-1 justify-center overflow-auto rounded-md border border-border bg-muted p-4">
          <PreviewFrame
            title={t('marketing_automation.composer.preview', 'Message preview')}
            html={srcDoc}
            className="h-[480px] border border-border bg-white"
            style={{ width: viewport === 'desktop' ? 600 : 375 }}
          />
        </div>
      </div>
    </div>
  )
}
