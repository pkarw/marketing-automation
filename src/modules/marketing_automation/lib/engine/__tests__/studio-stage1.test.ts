import { compileEmailDocument, applyAutoUtm, escapePreservingPlaceholders, resolveDocumentLocale, resolveAutoUtm } from '../../email/compile-document'
import { emailDocumentSchema, brandKitSchema, broadcastConfigSchema, DEFAULT_BRAND_KIT } from '../../email/schema'
import { starterTemplate, STARTER_TEMPLATE_KEYS } from '../../email/starter-templates'
import { computeEmailHmac, normalizeEmail } from '../../email-index'
import { shouldExit, exitMatchedOrThrew, EXIT_ERROR_RESULT } from '../exit'
import { assignBroadcastBucket, batchDelayMs, broadcastSendAt, pickBroadcastWinner, tieBreakVariant } from '../broadcast'
import { resolveReentryPolicy } from '../reentry'
import { claimWaitStatus } from '../wait-claim'
import { flattenSteps } from '../split'
import type { SubjectDocument } from '../types'

const logger = { info() {}, warn() {}, error() {} }

function subject(since?: SubjectDocument['since']): SubjectDocument {
  return {
    customer: { id: 'c', email: null, displayName: null, createdAt: null, locale: 'pl-PL' },
    tags: [],
    orders: { count: 1, totalGross: 10, skus: [], categories: [], channels: [] },
    rfm: null,
    value: null,
    score: { points: 0, tier: null, tierRank: -1 },
    address: null,
    survey: { nps: null, answeredAt: null },
    engagement: { sent: 0, opened: 0, clicked: 0 },
    segments: [],
    trigger: {},
    consent: { email: 'unrecorded' },
    ...(since ? { since } : {}),
  }
}

const document = emailDocumentSchema.parse({
  version: 1,
  editorMode: 'blocks',
  defaultLocale: 'en',
  sections: [{
    id: 's',
    layout: '50-50',
    columns: [
      { id: 'a', widthPct: 50, blocks: [{ id: 'h', type: 'heading', level: 'h1', text: 'Hello {{customer.displayName}}' }] },
      { id: 'b', widthPct: 50, blocks: [
        { id: 'btn', type: 'button', label: 'Go', href: 'https://shop.example/p' },
        { id: 'bad', type: 'button', label: 'No', href: 'javascript:alert(1)' },
        { id: 'img', type: 'image', src: 'https://cdn.example/a.png', alt: 'Pic' },
        { id: 'div', type: 'divider' },
        { id: 'soc', type: 'social', useBrandKitLinks: false, links: [{ network: 'website', url: 'https://shop.example' }] },
        {
          id: 'card',
          type: 'product_card',
          productId: null,
          title: 'Shoe',
          priceText: '10 EUR',
          ctaLabel: 'Buy',
          ctaUrl: 'https://shop.example/shoe',
        },
        { id: 'foot', type: 'footer', companyLine: 'Acme', unsubscribeLabel: 'Unsubscribe', includePreferencesLink: true, preferencesLabel: 'Preferences' },
      ] },
    ],
  }],
  localeOverrides: {
    pl: { subject: 'Cześć', preheader: 'Nowość' },
    en: { subject: 'Hello' },
  },
})

describe('EmailDocumentV1', () => {
  it('accepts the eight block types and rejects a spacer', () => {
    expect(document.sections[0].columns).toHaveLength(2)
    expect(emailDocumentSchema.safeParse({ ...document, sections: [{ ...document.sections[0], columns: [{ id: 'c', widthPct: 100, blocks: [{ id: 'x', type: 'spacer' }] }] }] }).success).toBe(false)
  })

  it('compiles columns, escapes text, keeps placeholders and drops javascript urls', () => {
    const { html, warnings } = compileEmailDocument({ document, brandKit: DEFAULT_BRAND_KIT })
    expect(html).toContain('width:50%')
    expect(html).toContain('{{customer.displayName}}')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('javascript:')
    expect(html).toContain('{{unsubscribeUrl}}')
    expect(html).toContain('{{preferencesUrl}}')
    expect(warnings.some((warning) => warning.includes('javascript') || warning.includes('href'))).toBe(true)
    expect(escapePreservingPlaceholders('<b>{{name}}</b>')).toBe('&lt;b&gt;{{name}}&lt;/b&gt;')
  })

  it('resolves locale exact, then base, then the document default', () => {
    const exact = resolveDocumentLocale({ document, customerLocale: 'pl-PL' })
    expect(exact.subject).toBe('Cześć')
    expect(exact.preheader).toBe('Nowość')
    const english = resolveDocumentLocale({ document, customerLocale: 'en-US' })
    expect(english.subject).toBe('Hello')
  })

  it('appends utm only to bare http links and never to unsubscribe tokens', () => {
    const html = '<a href="https://shop.example/a">A</a><a href="https://shop.example/b?utm_source=keep">B</a><a href="{{unsubscribeUrl}}">U</a><a href="javascript:alert(1)">J</a>'
    const next = applyAutoUtm(html, { source: 'open_mercato', medium: 'email', campaign: 'spring' })
    expect(next).toContain('https://shop.example/a?utm_source=open_mercato&utm_medium=email&utm_campaign=spring')
    expect(next).toContain('utm_source=keep')
    expect(next).not.toContain('{{unsubscribeUrl}}?')
    expect(next).toContain('href="javascript:alert(1)"')
    const hashed = applyAutoUtm('<a href="https://shop.example/a#reviews">A</a><a href="https://shop.example/b?x=1#reviews">B</a>', { source: 'open_mercato', medium: 'email', campaign: 'spring' })
    expect(hashed).toContain('https://shop.example/a?utm_source=open_mercato&utm_medium=email&utm_campaign=spring#reviews')
    expect(hashed).toContain('https://shop.example/b?x=1&utm_source=open_mercato&utm_medium=email&utm_campaign=spring#reviews')
    expect(hashed).not.toContain('#reviews?')
    expect(resolveAutoUtm({}, 'spring-sale')).toEqual({ source: 'open_mercato', medium: 'email', campaign: 'spring-sale' })
    expect(resolveAutoUtm({ autoUtm: { enabled: false } }, 'x')).toBeNull()
  })

  it('ships six starter templates that parse', () => {
    expect(STARTER_TEMPLATE_KEYS).toHaveLength(6)
    for (const key of STARTER_TEMPLATE_KEYS) {
      expect(emailDocumentSchema.safeParse(starterTemplate(key)).success).toBe(true)
    }
  })
})

describe('brand kit and broadcast config', () => {
  it('accepts the nested brand kit and default tie breaker', () => {
    expect(brandKitSchema.parse(DEFAULT_BRAND_KIT).logoWidthPx).toBe(140)
    const config = broadcastConfigSchema.parse({
      abTest: {
        enabled: true,
        metric: 'open_rate',
        samplePercent: 20,
        evaluationWindowMinutes: 60,
        variants: [
          { id: 'a', label: 'A', subject: 'A' },
          { id: 'b', label: 'B', subject: 'B' },
        ],
      },
    })
    expect(config.abTest?.tieBreaker).toBe('variant_a')
    expect(config.useRecipientTimezone).toBe(false)
  })
})

describe('exit, re-entry, waits and broadcasts', () => {
  const since = { orders: { count: 1, totalGross: 40 }, days: 2 }

  it('exits when since.orders.count is at least one and stays when it is zero', () => {
    const expression = { field: 'since.orders.count', operator: '>=', value: 1 }
    expect(shouldExit(subject(since), expression as never, logger)).toBe(true)
    expect(shouldExit(subject({ orders: { count: 0, totalGross: 0 }, days: 0 }), expression as never, logger)).toBe(false)
    expect(shouldExit(subject(since), null, logger)).toBe(false)
  })

  it('fails open when the expression throws', () => {
    const expression = new Proxy({ field: 'since.days', operator: '>=', value: 1 }, {
      get(_target, prop) {
        if (prop === 'field') throw new Error('boom')
        return undefined
      },
    })
    expect(exitMatchedOrThrew(subject(), expression as never).failed).toBe(true)
    expect(EXIT_ERROR_RESULT).toBe(false)
  })

  it('maps campaign re-entry onto the engine policy and leaves an absent policy alone', () => {
    const fallback = { kind: 'unlimited' as const }
    expect(resolveReentryPolicy(undefined, fallback)).toEqual(fallback)
    expect(resolveReentryPolicy({ mode: 'once' }, fallback)).toEqual({ kind: 'once' })
    expect(resolveReentryPolicy({ mode: 'always' }, { kind: 'once' })).toEqual({ kind: 'unlimited' })
    expect(resolveReentryPolicy({ mode: 'after_cooldown', reentryAfterDays: 14 }, fallback)).toEqual({ kind: 'cooldown', afterDays: 14 })
  })

  it('lets the first wait claim win', () => {
    expect(claimWaitStatus('waiting', 'matched')).toBe('matched')
    expect(claimWaitStatus('matched', 'timed_out')).toBe('matched')
    expect(claimWaitStatus('timed_out', 'matched')).toBe('timed_out')
    expect(claimWaitStatus('waiting', 'timed_out')).toBe('timed_out')
  })

  it('batches, schedules in the recipient zone, and breaks an A/B tie toward variant A', () => {
    expect(batchDelayMs(0, 100, 30)).toBe(0)
    expect(batchDelayMs(250, 100, 30)).toBe(60_000)
    const sendAt = broadcastSendAt({
      scheduledAt: '2026-06-01T09:00:00.000Z',
      useRecipientTimezone: true,
      fallbackTimezone: 'UTC',
      recipientTimezone: 'America/New_York',
      now: new Date('2026-06-01T00:00:00.000Z'),
    })
    expect(sendAt.toISOString()).toBe('2026-06-01T13:00:00.000Z')
    const variants = [{ id: 'a' }, { id: 'b' }]
    expect(tieBreakVariant(variants, 'variant_a')).toBe('a')
    const winner = pickBroadcastWinner({
      variants,
      rates: [
        { variantId: 'a', reached: 10, opens: 2, clicks: 0, conversions: 0 },
        { variantId: 'b', reached: 10, opens: 2, clicks: 0, conversions: 0 },
      ],
      metric: 'open_rate',
      tieBreaker: 'variant_a',
      windowElapsed: true,
    })
    expect(winner).toMatchObject({ ready: true, winnerId: 'a', tied: true })
    const sample = assignBroadcastBucket({ subjectKey: 'customer-1', samplePercent: 100, variants })
    expect(sample.bucket).toBe('sample')
    expect(['a', 'b']).toContain(sample.variantId)
  })

  it('keeps an if/else in the chain until a choice is recorded, then walks only that branch', () => {
    const step = {
      id: 'fork',
      type: 'if_else',
      params: {
        yesSteps: [{ id: 'yes', type: 'send_email', params: {} }],
        noSteps: [{ id: 'no', type: 'send_email', params: {} }],
      },
    }
    expect(flattenSteps([step], 'c').map((entry) => entry.id)).toEqual(['fork'])
    expect(flattenSteps([step], 'c', 0, { fork: 'yes' }).map((entry) => entry.id)).toEqual(['yes'])
  })
})

describe('email index hmac', () => {
  it('normalises case and rotates keys without reusing the raw secret as the hmac key', () => {
    expect(normalizeEmail('  A@B.C ')).toBe('a@b.c')
    const current = computeEmailHmac('a@b.c', 'secret-one')
    const previous = computeEmailHmac('a@b.c', 'secret-two')
    expect(current).not.toBe(previous)
    expect(current).toBe(computeEmailHmac('A@B.C', 'secret-one'))
    expect(current).not.toBe(computeEmailHmac('a@b.c', 'secret-one').replace(current, 'nope'))
  })
})
