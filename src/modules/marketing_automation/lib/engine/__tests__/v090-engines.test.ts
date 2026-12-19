import { invoiceIsOverdue, guardAppliesToSend, DEFAULT_INVOICE_GUARD } from '../invoice-guard'
import { thompsonWeights, applyExplorationFloor, DEFAULT_EXPLORATION_FLOOR } from '../bandit'
import { warmupLimitForDay, warmupBrakeTripped } from '../warmup'
import { contactIsInactive, isAppleMppOpen, DEFAULT_SUNSET } from '../sunset'
import { hashAdEmail, normalizeAdEmail } from '../ad-hash'
import { diffMembership } from '../ad-delta'

describe('v0.9 engines', () => {
  test('invoice guard waits for the grace period', () => {
    const now = new Date('2026-12-19T00:00:00Z')
    expect(invoiceIsOverdue({ outstandingAmount: 200, dueDate: new Date('2026-12-15T00:00:00Z'), now, graceDays: 7 })).toBe(false)
    expect(invoiceIsOverdue({ outstandingAmount: 200, dueDate: new Date('2026-12-01T00:00:00Z'), now, graceDays: 7 })).toBe(true)
    expect(guardAppliesToSend({
      policyEnabled: true,
      campaignOverride: 'inherit',
      promotional: true,
      transactional: false,
      dunningJourney: false,
      quoteFollowup: false,
      allowQuoteFollowup: DEFAULT_INVOICE_GUARD.allowQuoteFollowup,
    })).toBe(true)
  })

  test('bandit keeps a 10% exploration floor after cold start', () => {
    const weights = applyExplorationFloor({ a: 0.9, b: 0.09, c: 0.01 }, DEFAULT_EXPLORATION_FLOOR)
    expect(weights.c).toBeGreaterThanOrEqual(0.09)
    const result = thompsonWeights({
      arms: [
        { key: 'a', impressions: 200, clicks: 40, conversions: 20, netRevenue: 4000 },
        { key: 'b', impressions: 200, clicks: 10, conversions: 4, netRevenue: 400 },
      ],
      goal: 'net_revenue',
      seed: 7,
    })
    expect(result.coldStart).toBe(false)
    expect(result.weights.a + result.weights.b).toBeCloseTo(1)
  })

  test('warmup ramps and brakes on bounce', () => {
    expect(warmupLimitForDay({ dayIndex: 0, startPerDay: 200, targetPerDay: 20000, profile: 'standard' })).toBe(200)
    expect(warmupLimitForDay({ dayIndex: 3, startPerDay: 200, targetPerDay: 20000, profile: 'standard' })).toBeGreaterThan(200)
    expect(warmupBrakeTripped({ sent: 100, hardBounces: 3, complaints: 0, bounceBrake: 0.02, spamBrake: 0.001 }).tripped).toBe(true)
  })

  test('sunset ignores Apple MPP opens', () => {
    const deliveredAt = new Date('2026-12-01T10:00:00Z')
    expect(isAppleMppOpen({ deliveredAt, openedAt: new Date('2026-12-01T10:00:01Z') })).toBe(true)
    expect(contactIsInactive({
      lastClickAt: null,
      lastPurchaseAt: null,
      lastOpenAt: new Date('2026-12-01T10:00:01Z'),
      lastOpenWasMpp: true,
      campaignsSent: 8,
      now: new Date('2026-12-19T00:00:00Z'),
      policy: DEFAULT_SUNSET,
    })).toBe(true)
  })

  test('ad hashes and deltas are incremental', () => {
    expect(normalizeAdEmail(' Ada@Example.COM ')).toBe('ada@example.com')
    expect(hashAdEmail('Ada@Example.COM')).toHaveLength(64)
    expect(diffMembership(['a', 'b'], ['b', 'c'])).toEqual({ added: ['c'], removed: ['a'], unchanged: ['b'] })
  })
})
