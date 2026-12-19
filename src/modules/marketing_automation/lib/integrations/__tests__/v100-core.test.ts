import { applyAutoUtm } from '../../email/compile-document'
import { buildTaggedUrl, previewTaggedUrl, shouldSkipUtm, DEFAULT_UTM_TEMPLATE } from '../utm'
import { maskSecret } from '../mask'
import { registerEmailBlock, registerMarketingStep, registerSegmentSource, __resetSdkRegistryForTests, listRegisteredEmailBlocks, sanitizeCustomHtml } from '../../sdk/registry'
import { z } from 'zod'

describe('v0.10 core helpers', () => {
  beforeEach(() => __resetSdkRegistryForTests())

  test('masks secrets and never returns the raw value', () => {
    expect(maskSecret('super-secret-a8f2')).toBe('••••a8f2')
    expect(maskSecret('super-secret-a8f2')).not.toContain('super-secret')
  })

  test('UTM builder skips unsubscribe, mailto and hash links', () => {
    expect(shouldSkipUtm('mailto:a@b.c')).toBe(true)
    expect(shouldSkipUtm('{{unsubscribeUrl}}')).toBe(true)
    const tagged = previewTaggedUrl('https://store.example.com/collection', DEFAULT_UTM_TEMPLATE, { channel: 'email', campaignName: 'spring 2026', variant: 'variant_b' })
    expect(tagged).toContain('utm_source=open_mercato')
    expect(tagged).not.toContain('{{')
    expect(buildTaggedUrl('https://shop.example/a?utm_campaign=keep', DEFAULT_UTM_TEMPLATE, { channel: 'email', campaignName: 'spring' }, true)).toContain('utm_campaign=keep')
  })

  test('applyAutoUtm still skips unsubscribe tokens', () => {
    const html = '<a href="https://shop.example/a">A</a><a href="{{unsubscribeUrl}}">U</a><a href="mailto:x@y.z">M</a>'
    const next = applyAutoUtm(html, { source: 'open_mercato', medium: 'email', campaign: 'spring' })
    expect(next).toContain('utm_source=open_mercato')
    expect(next).not.toContain('{{unsubscribeUrl}}?')
    expect(next).toContain('mailto:x@y.z')
  })

  test('SDK registration is idempotent and sanitizes HTML', () => {
    registerEmailBlock({ type: 'custom:booking:reservation_card', label: 'Reservation', render: () => '<p>ok</p><script>alert(1)</script>' })
    registerEmailBlock({ type: 'custom:booking:reservation_card', label: 'Reservation', render: () => '<p>ok</p>' })
    expect(listRegisteredEmailBlocks()).toHaveLength(1)
    expect(sanitizeCustomHtml('<p>ok</p><script>alert(1)</script>')).not.toContain('script')
    registerMarketingStep({
      type: 'custom:booking:postcard',
      labelKey: 'booking.step.postcard',
      paramsSchema: z.object({}),
      uiFields: [],
      async execute() { return { status: 'done' } },
    })
    registerSegmentSource({
      namespace: 'booking',
      label: 'Bookings',
      fields: [{ path: 'booking.active', group: 'customer', labelKey: 'booking.active', kind: 'number', operators: ['>='] }],
    })
  })
})
