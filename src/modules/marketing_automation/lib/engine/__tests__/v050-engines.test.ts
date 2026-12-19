import { attributeByModel, attributeFirstTouch, attributeLastTouch } from '../attribution-models'
import { orderRevenue } from '../net-revenue'
import { classifyRfmGroup } from '../rfm-groups'
import { decideStockGuardrail } from '../stock-guardrail'
import { nextBatchSize, isRestocked } from '../back-in-stock'
import { buyingGroupIsActive } from '../buying-group'
import { resolvePriceDropAudience } from '../../price-drop-targeting'
import { isInboundSalesReply } from '../../sales-reply-pause'

describe('v0.5 attribution models', () => {
  const touches = [
    { conversionId: 'o1', sourceId: 'a', occurredAt: new Date('2026-01-01'), amount: 90, currencyCode: 'PLN' },
    { conversionId: 'o1', sourceId: 'b', occurredAt: new Date('2026-01-03'), amount: 90, currencyCode: 'PLN' },
  ]

  test('first touch gives the first source the whole amount', () => {
    expect(attributeFirstTouch(touches)).toEqual([
      expect.objectContaining({ sourceId: 'a', amount: 90, weight: 1 }),
    ])
  })

  test('last touch gives the last source the whole amount', () => {
    expect(attributeLastTouch(touches)[0].sourceId).toBe('b')
  })

  test('linear splits equally', () => {
    const shares = attributeByModel(touches, 'linear')
    expect(shares.map((row) => row.amount).sort()).toEqual([45, 45])
  })
})

describe('true net paid revenue', () => {
  test('refunds reduce net paid and cancelled orders contribute nothing', () => {
    expect(orderRevenue({ grandTotalGross: '100', paidTotal: '100', refundedTotal: '30' }, 'net_paid').netPaid).toBe(70)
    expect(orderRevenue({ status: 'cancelled', grandTotalGross: '100', paidTotal: '100' }, 'net_paid').attributed).toBe(0)
  })
})

describe('RFM presets on a small shop', () => {
  test('ten buyers still receive a named group', () => {
    const population = Array.from({ length: 10 }, (_, index) => ({
      subjectEntityId: `p${index}`,
      recencyDays: index * 10,
      frequency: 10 - index,
      monetary: (10 - index) * 100,
    }))
    expect(classifyRfmGroup(population[0], population)).toBe('champions')
  })
})

describe('stock guardrails and restock batches', () => {
  test('out of stock hides a card when that is the authored action', () => {
    const decision = decideStockGuardrail(
      { id: 'c', type: 'product_card', productId: 'p1', title: 'A', priceText: '1', ctaLabel: 'Buy', ctaUrl: 'https://example.com', stockGuardrail: { enabled: true, onOutOfStock: 'hide' } },
      { state: 'out_of_stock', availableQuantity: 0, canFulfil: false },
      [],
    )
    expect(decision.action).toBe('hide')
  })

  test('a missing stockGuardrail uses the same defaults as Email Studio', () => {
    const block = { id: 'c', type: 'product_card' as const, productId: 'p1', title: 'A', priceText: '1', ctaLabel: 'Buy', ctaUrl: 'https://example.com' }
    expect(decideStockGuardrail(block, { state: 'out_of_stock', availableQuantity: 0, canFulfil: false }, [])).toEqual({ action: 'hide' })
    expect(decideStockGuardrail(block, { state: 'low_stock', availableQuantity: 3, canFulfil: true }, [])).toEqual({
      action: 'keep',
      badge: 'Last items in stock',
    })
    expect(decideStockGuardrail(
      { ...block, stockGuardrail: { enabled: false, onOutOfStock: 'hide' } },
      { state: 'out_of_stock', availableQuantity: 0, canFulfil: false },
      [],
    )).toEqual({ action: 'keep' })
  })

  test('a restock batch never exceeds available quantity', () => {
    expect(nextBatchSize(5, 25, 2)).toBe(5)
    expect(nextBatchSize(1, 25, 2)).toBe(0)
    expect(isRestocked('out_of_stock', { state: 'in_stock', canFulfil: true })).toBe(true)
  })
})

describe('buying group and sales reply', () => {
  test('two active people make a buying group', () => {
    const now = new Date('2026-12-19')
    expect(buyingGroupIsActive([
      { personEntityId: 'a', role: 'decision_maker', lastActivityAt: now },
      { personEntityId: 'b', role: 'evaluator', lastActivityAt: now },
    ], { minPeople: 2, windowDays: 14, now })).toBe(true)
  })

  test('outbound sales messages never count as a customer reply', () => {
    expect(isInboundSalesReply({ direction: 'outbound' })).toBe(false)
    expect(isInboundSalesReply({ direction: 'inbound' })).toBe(true)
  })
})

describe('price-drop 2.0 targeting', () => {
  test('abandoned-cart targeting stays on watches until a stable cart query exists', async () => {
    const audience = await resolvePriceDropAudience({ watchSubjectIds: ['p1'], includeAbandonedCarts: true, catalogProductId: 'prod' })
    expect(audience.source).toBe('watches')
    expect(audience.subjectEntityIds).toEqual(['p1'])
  })
})
