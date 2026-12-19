import { evaluateFatigue, validateChannelCaps, DEFAULT_FATIGUE_POLICY } from '../fatigue'
import { mappingTypeError, matchRecommendationRules, pathAllowed, shouldWriteCrm } from '../quiz'
import { clawbackPoints, decideTierChange, isSelfReferral, partialReturnKeepsReferral, pointsForOrder } from '../loyalty'
import { detectRevenueAnomaly, growthPlanMarkdown, revenueAnomalyFired, MIN_BASELINE_DAYS } from '../growth'

describe('fatigue cap 2.0', () => {
  const counts = { last24h: 2, last7d: 5, last30d: 5, channel7d: { sms: 1 } }

  it('never caps transactional or DOI traffic', () => {
    expect(evaluateFatigue({
      policy: { ...DEFAULT_FATIGUE_POLICY, enabled: true },
      counts,
      channel: 'email',
      priority: 'transactional',
    }).action).toBe('allow')
  })

  it('defers marketing when the 7d budget is spent', () => {
    const decision = evaluateFatigue({
      policy: { ...DEFAULT_FATIGUE_POLICY, enabled: true, onLimit: 'defer_until_slot' },
      counts: { last24h: 1, last7d: 5, last30d: 5, channel7d: { sms: 1 } },
      channel: 'email',
      priority: 'low',
    })
    expect(decision.action).toBe('defer')
    expect(decision.reason).toBe('limit_7d')
  })

  it('lets the stricter customer preference win', () => {
    const decision = evaluateFatigue({
      policy: { ...DEFAULT_FATIGUE_POLICY, enabled: true, max7d: 10 },
      counts: { last24h: 1, last7d: 1, last30d: 1, channel7d: {} },
      channel: 'email',
      priority: 'normal',
      preferenceMaxPerWeek: 1,
    })
    expect(decision.reason).toBe('preference_cap')
  })

  it('rejects a channel cap larger than the shared 7d budget', () => {
    expect(validateChannelCaps({ max7d: 5, channelCaps: { sms: 6 } })).toBe('sms')
  })
})

describe('quiz mapping', () => {
  it('refuses a multi-select answer into a numeric CRM field', () => {
    expect(mappingTypeError({
      questionKey: 'taste',
      questionKind: 'multi',
      customFieldKey: 'score',
      customFieldKind: 'integer',
    })).toMatch(/cannot write/)
  })

  it('does not write CRM without email and consent', () => {
    expect(shouldWriteCrm({ email: null, consent: true })).toBe(false)
    expect(shouldWriteCrm({ email: 'a@b.c', consent: false })).toBe(false)
    expect(shouldWriteCrm({ email: 'a@b.c', consent: true })).toBe(true)
  })

  it('matches the first recommendation rule and hides checkout', () => {
    const rule = matchRecommendationRules({ brew: 'espresso' }, [
      { id: '1', priority: 1, questionKey: 'brew', operator: 'eq', value: 'espresso', skus: ['CREMA'] },
    ])
    expect(rule?.skus).toEqual(['CREMA'])
    expect(pathAllowed('/checkout', { hideCheckout: true })).toBe(false)
    expect(pathAllowed('/shop', { hideCheckout: true })).toBe(true)
  })
})

describe('loyalty ledger rules', () => {
  it('awards true-net-paid points with the tier multiplier', () => {
    expect(pointsForOrder(100, { kind: 'order', enabled: true, pointsPerUnit: 1, unitAmount: 10 }, 1.5)).toBe(15)
  })

  it('claws back proportionally on a partial return', () => {
    expect(clawbackPoints(10, 100, 50)).toBe(5)
    expect(clawbackPoints(10, 100, 0)).toBe(10)
  })

  it('protects a manual VIP tier and starts a grace period otherwise', () => {
    const locked = decideTierChange({
      currentKey: 'gold', proposedKey: 'silver', lockedManual: true, protectManual: true,
      gracePeriodDays: 30, now: new Date('2026-12-19T00:00:00Z'), atRiskUntil: null,
    })
    expect(locked.nextKey).toBe('gold')
    const grace = decideTierChange({
      currentKey: 'gold', proposedKey: 'silver', lockedManual: false, protectManual: true,
      gracePeriodDays: 30, now: new Date('2026-12-19T00:00:00Z'), atRiskUntil: null,
    })
    expect(grace.atRisk).toBe(true)
    expect(grace.nextKey).toBe('gold')
  })

  it('blocks self-referral and keeps a reward when a partial return stays above the threshold', () => {
    expect(isSelfReferral({ referrerEmail: 'A@B.C', referredEmail: 'a@b.c' })).toBe(true)
    expect(partialReturnKeepsReferral(160, 150)).toBe(true)
    expect(partialReturnKeepsReferral(90, 150)).toBe(false)
  })
})

describe('growth detector', () => {
  it('collects a baseline before firing', () => {
    const series = Array.from({ length: 5 }, (_, i) => ({ day: `d${i}`, value: 100 }))
    expect(detectRevenueAnomaly(series).collecting).toBe(true)
    expect(series.length).toBeLessThan(MIN_BASELINE_DAYS)
  })

  it('fires on a >20% revenue drop', () => {
    const series = Array.from({ length: 15 }, (_, i) => ({ day: `d${i}`, value: i === 14 ? 50 : 100 }))
    const signal = detectRevenueAnomaly(series)
    expect(revenueAnomalyFired(signal)).toBe(true)
  })

  it('renders an MCP markdown fallback that states HITL', () => {
    expect(growthPlanMarkdown({
      title: 'Win-back',
      diagnosis: 'At-risk wave',
      artifacts: ['segment draft'],
      reviewUrl: '/backend/marketing/growth-briefings',
    })).toMatch(/HITL/)
  })
})
