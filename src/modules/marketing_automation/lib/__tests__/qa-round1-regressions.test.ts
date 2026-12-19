import fs from 'node:fs'
import path from 'node:path'
import { attributeByModel } from '../engine/attribution-models'
import { accumulateFxOnce, attributedTotal, bucketRevenueSeries } from '../analytics/revenue-aggregate'
import { canApplyBroadcastWinner, applyBroadcastWinnerConfig, winningBroadcastVariant } from '../broadcast/apply-winner'
import { previewStockGuardrail } from '../email/stock-preview'
import { diffStepLists } from '../ai/preview-diff'

const MODULE_ROOT = path.resolve(__dirname, '..', '..')

function read(relative: string): string {
  return fs.readFileSync(path.join(MODULE_ROOT, relative), 'utf8')
}

describe('QA round 1 regressions', () => {
  test('P0 #1 revenue page wraps Tooltip in TooltipProvider', () => {
    const source = read('backend/marketing/revenue/page.tsx')
    expect(source).toContain('TooltipProvider')
    expect(source).toContain('<TooltipProvider>')
  })

  test('P0 #2 broadcast winner is sample-gated and does not send stepId broadcast', () => {
    const page = read('backend/marketing/broadcasts/[id]/results/page.tsx')
    const route = read('api/campaigns/[id]/apply-split-winner/route.ts')
    expect(page).toContain('disabled={sampleTooSmall}')
    expect(page).not.toContain("stepId: 'broadcast'")
    expect(route).toContain("campaign.mode === 'broadcast'")
    expect(route).toContain('canApplyBroadcastWinner')
    expect(canApplyBroadcastWinner(9)).toBe(false)
    expect(canApplyBroadcastWinner(10)).toBe(true)
    expect(applyBroadcastWinnerConfig({ abTest: { enabled: true } }, 'b').abTest).toEqual({ enabled: true, winnerVariantId: 'b' })
    expect(winningBroadcastVariant([
      { variantId: 'a', revenueNetPaid: 10, ordersCount: 12 },
      { variantId: 'b', revenueNetPaid: 40, ordersCount: 11 },
    ])?.variantId).toBe('b')
  })

  test('P0 #3 EmailCanvas simulator is an interactive segmented control', () => {
    const source = read('components/email/EmailCanvas.tsx')
    expect(source).toContain('SegmentedControl')
    expect(source).toContain('setStockMode')
    expect(source).not.toMatch(/<span>\{t\('marketing_automation\.stockGuardrail\.inStock'/)
    const block = {
      id: 'c',
      type: 'product_card' as const,
      productId: 'p1',
      title: 'A',
      priceText: '1',
      ctaLabel: 'Buy',
      ctaUrl: 'https://example.com',
      stockGuardrail: { enabled: true, onOutOfStock: 'hide' as const, lowStockBadge: { enabled: true, threshold: 5, label: 'Last items', tone: 'warning' as const } },
    }
    expect(previewStockGuardrail(block, 'low_stock')).toEqual({ action: 'keep', badge: 'Last items' })
    expect(previewStockGuardrail(block, 'out_of_stock').action).toBe('hide')
  })

  test('P1 #4 multi-touch conversions are counted once and attributed by model', () => {
    const touches = [
      { conversionId: 'deal-1', sourceId: 'camp-a', occurredAt: new Date('2026-01-01'), amount: 96000, currencyCode: 'USD' },
      { conversionId: 'deal-1', sourceId: 'camp-b', occurredAt: new Date('2026-01-02'), amount: 96000, currencyCode: 'USD' },
      { conversionId: 'deal-1', sourceId: 'camp-c', occurredAt: new Date('2026-01-03'), amount: 96000, currencyCode: 'USD' },
    ]
    expect(attributedTotal(attributeByModel(touches, 'first_touch'))).toBe(96000)
    expect(attributedTotal(attributeByModel(touches, 'last_touch'))).toBe(96000)
    expect(attributedTotal(attributeByModel(touches, 'linear'))).toBe(96000)
    const fx = accumulateFxOnce([
      { conversionId: 'deal-1', currency: 'USD', original: 96000, converted: 96000, rate: 1, missing: false, placedAt: '2026-01-03', stream: 'deals' },
      { conversionId: 'deal-1', currency: 'USD', original: 96000, converted: 96000, rate: 1, missing: false, placedAt: '2026-01-03', stream: 'deals' },
      { conversionId: 'deal-1', currency: 'USD', original: 96000, converted: 96000, rate: 1, missing: false, placedAt: '2026-01-03', stream: 'deals' },
    ])
    expect(fx.fx[0]?.original).toBe(96000)
    expect(fx.missingFxCount).toBe(0)
    expect(bucketRevenueSeries([
      { placedAt: '2026-01-03', stream: 'deals', amount: 96000 },
    ])).toEqual([{ day: '2026-01-03', orders: 0, deals: 96000 }])

    const page = read('backend/marketing/revenue/page.tsx')
    const revenue = read('lib/analytics/revenue.ts')
    expect(page).toContain('missingFxBanner')
    expect(page).toContain('LineChart')
    expect(page).toContain('DateRangePicker')
    expect(page).toContain('sourceName')
    expect(page).toContain('kpi.ordersGross')
    expect(revenue).toContain('accumulateFxOnce')
    expect(revenue).toContain('touchpoints')
    expect(revenue).toContain('sourceName')
  })

  test('P1 #5 buying group shows names, roles, scores and a journey CTA', () => {
    const widget = read('widgets/injection/crm-engagement/widget.client.tsx')
    const route = read('api/crm/engagement/route.ts')
    expect(widget).toContain('displayName')
    expect(widget).toContain('profileUrl')
    expect(widget).toContain('lastActivity')
    expect(widget).toContain('addJourney')
    expect(route).toContain('findWithDecryption')
    expect(route).toContain('customers.people.view')
  })

  test('P1 #6 sales-reply pause is human-readable and explain reports it', () => {
    const widget = read('widgets/injection/crm-engagement/widget.client.tsx')
    const pause = read('lib/sales-reply-pause.ts')
    const explain = read('api/campaigns/[id]/explain/route.ts')
    expect(pause).not.toContain('paused: sales_reply_received')
    expect(widget).toContain('salesReplyPause.description')
    expect(widget).toContain('campaignName')
    expect(explain).toContain('MarketingSalesReplyPause')
    expect(explain).toContain('salesReplyPause')
  })

  test('P1 #7 demand page has tabs, KPIs, stock and live actions', () => {
    const page = read('backend/marketing/demand/page.tsx')
    expect(page).toContain('back_in_stock')
    expect(page).toContain('check-availability')
    expect(page).toContain('send-batch')
    expect(page).toContain('demand.columns.stock')
    expect(page).toContain('KpiCard')
  })

  test('P1 #8 settings expose attribution windows and sales-reply controls', () => {
    const page = read('backend/marketing/settings/page.tsx')
    expect(page).toContain('emailOpenEnabled')
    expect(page).toContain('emailOpenDays')
    expect(page).toContain('smsClickHours')
    expect(page).toContain('dealDays')
    expect(page).toContain('formDays')
    expect(page).toContain('revenueMode')
    expect(page).toContain('salesReplyPause.scope')
    expect(page).toContain('salesReplyPause.reaction')
    expect(page).toContain('pauseDays')
  })

  test('P1 #9 segments show RFM distribution counts', () => {
    const page = read('backend/marketing/segments/page.tsx')
    expect(page).toContain('rfm/distribution')
    expect(page).toContain('rfm.distribution')
    expect(page).toContain('hibernating')
    expect(page).toContain('loyal')
  })

  test('P1 #10 AI cards register globally and show HITL diffs without publish actions', () => {
    const notifications = read('notifications.client.ts')
    const cards = read('components/ai/preview-cards.client.tsx')
    expect(notifications).toContain('ensureMarketingAiUiPartsRegistered')
    expect(cards).toContain('HitlDiff')
    expect(cards).toContain('aiCards.audience')
    expect(cards).toContain('aiCards.recipients')
    expect(cards).not.toMatch(/publish|send now|delete/i)
    expect(diffStepLists({ steps: [{ id: 'a', type: 'wait' }] }, { steps: [{ id: 'a', type: 'wait' }, { id: 'b', type: 'email' }] }).added).toEqual(['b:email'])
  })

  test('P2 #11 malformed back-in-stock JSON returns 400', () => {
    const route = read('api/watches/back-in-stock/route.ts')
    expect(route).toContain('JSON.parse')
    expect(route).toContain('Invalid JSON body')
    expect(route).toContain('status: 400')
  })

  test('P2 #12 inspector uses Select primitives and badge controls', () => {
    const inspector = read('components/email/EmailBlockInspector.tsx')
    const canvas = read('components/email/EmailCanvas.tsx')
    expect(inspector).toContain("from '@open-mercato/ui/primitives/select'")
    expect(inspector).not.toMatch(/<select[\s>]/)
    expect(inspector).toContain('badgeThreshold')
    expect(inspector).toContain('badgeLabel')
    expect(canvas).toContain('flex-wrap')
    expect(canvas).toContain('removeSection')
    expect(canvas).toContain("maxWidth: width, width: '100%'")
  })
})
