import { ISSUE_PROMOTION_CODE_DEFAULTS, couponExpiresAt, previewCouponCode } from '../coupon-code'
import { blockVisibleFor } from '../visibility'
import { DEFAULT_SERVICE_GUARD, matchingServiceCases, resolveServiceGuard } from '../service-guard'
import { CART_SUMMARY_DEFAULTS, decideCartLine } from '../cart-summary'
import { pickPortalMessage, SEND_PORTAL_MESSAGE_DEFAULTS, NOTIFY_STAFF_PUSH_DEFAULTS } from '../portal-message'
import { attributeCoupons } from '../coupon-attribution'
import { compileEmailDocument } from '../../email/compile-document'
import { emailDocumentSchema } from '../../email/schema'

describe('v0.6 coupon defaults', () => {
  test('UI and engine share the same defaults', () => {
    expect(ISSUE_PROMOTION_CODE_DEFAULTS.dedupe).toBe(true)
    expect(ISSUE_PROMOTION_CODE_DEFAULTS.expiresInMinutes).toBe(2880)
    expect(ISSUE_PROMOTION_CODE_DEFAULTS.maxUsesPerCustomer).toBe(1)
    expect(previewCouponCode('SAVE', 6)).toBe('SAVE-8K4P9M')
  })

  test('code expiry never exceeds the promotion end', () => {
    const now = new Date('2026-12-19T00:00:00Z')
    const ends = new Date('2026-12-20T00:00:00Z')
    expect(couponExpiresAt(now, 2880, ends).toISOString()).toBe(ends.toISOString())
  })
})

describe('v0.6 visibility and cart guardrails', () => {
  test('AND rules hide a block the persona does not match', () => {
    expect(blockVisibleFor({
      enabled: true,
      combinator: 'and',
      rules: [
        { dimension: 'customer_groups', operator: 'in', values: ['Hurtownicy VIP'] },
        { dimension: 'locale', operator: 'in', values: ['pl'] },
      ],
    }, { customerGroups: ['Hurtownicy VIP'], locale: 'en' })).toBe(false)
  })

  test('cart summary hides an out of stock line by default', () => {
    expect(decideCartLine(CART_SUMMARY_DEFAULTS.stockGuardrail, { state: 'out_of_stock', availableQuantity: 0, canFulfil: false })).toEqual({ action: 'hide' })
  })
})

describe('v0.6 portal, guards and attribution', () => {
  test('portal picks the highest priority message', () => {
    const picked = pickPortalMessage([
      { id: 'a', priority: 1, createdAt: new Date('2026-12-01'), placement: 'dashboard', expiresAt: null, dismissedAt: null, clickedAt: null },
      { id: 'b', priority: 3, createdAt: new Date('2026-12-02'), placement: 'both', expiresAt: null, dismissedAt: null, clickedAt: null },
    ], 'dashboard', new Date('2026-12-19'))
    expect(picked?.id).toBe('b')
    expect(SEND_PORTAL_MESSAGE_DEFAULTS.placement).toBe('dashboard')
    expect(NOTIFY_STAFF_PUSH_DEFAULTS.titleMax).toBe(65)
  })

  test('service guard defaults on and ignores closed cases', () => {
    expect(DEFAULT_SERVICE_GUARD.enabled).toBe(true)
    expect(resolveServiceGuard(null, null).behavior).toBe('hold')
    expect(matchingServiceCases(DEFAULT_SERVICE_GUARD, [{ kind: 'return', id: '1', label: 'RET-1', openedAt: '2026-12-17', href: null }])).toHaveLength(1)
  })

  test('coupon attribution reports redemption rate', () => {
    const stats = attributeCoupons([
      { campaignId: 'c', promotionId: 'p', redeemedAt: new Date('2026-12-19T06:00:00Z'), issuedAt: new Date('2026-12-19T00:00:00Z'), discountAmount: 10, orderNet: 100, refunded: 20 },
      { campaignId: 'c', promotionId: 'p', redeemedAt: null, issuedAt: new Date('2026-12-19T00:00:00Z'), discountAmount: 0, orderNet: 0, refunded: 0 },
    ], [{ net: 80 }])
    expect(stats.issued).toBe(2)
    expect(stats.redeemed).toBe(1)
    expect(stats.trueNetRevenue).toBe(80)
  })
})

describe('v0.6 email compile', () => {
  test('coupon and cart blocks render sample values, never raw tokens', () => {
    const document = emailDocumentSchema.parse({
      version: 1,
      editorMode: 'blocks',
      defaultLocale: 'en',
      sections: [{
        id: 's1',
        layout: '100',
        columns: [{
          id: 'c1',
          widthPct: 100,
          blocks: [
            { id: 'coupon', type: 'coupon_code', source: 'journey_step', heading: 'Your code', showExpiry: true, showCta: true, ctaLabel: 'Use code', ctaUrl: '/cart', autoApply: true, frame: 'dashed' },
            { id: 'cart', type: 'cart_summary', layout: 'list', maxItems: 3, showThumbnails: true, showPrices: true, showCta: true, ctaLabel: 'Return to cart', ctaUrl: '/cart' },
          ],
        }],
      }],
    })
    const html = compileEmailDocument({ document, commerce: { couponCode: 'SAVE-8K4P9M' } }).html
    expect(html).toContain('SAVE-8K4P9M')
    expect(html).toContain('Ethiopia Yirgacheffe')
    expect(html).not.toContain('{{coupon.code}}')
  })
})
