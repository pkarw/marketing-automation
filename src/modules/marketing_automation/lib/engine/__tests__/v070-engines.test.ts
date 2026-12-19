import { assignHoldoutBucket, holdoutAppliesToPurpose, shouldSuppressForHoldout } from '../holdout'
import { liftFromRevenueSamples, twoProportionZTest, welchTTest, sampleMoments } from '../lift-stats'
import { filterMppOpens, isImmediateMppOpen, stoConfidence } from '../mpp'
import { editInvalidatesApproval, nextApprovalStatus, publishBlockedByReview } from '../approval'
import { brandSumsMatchOrgTotal, reconcileChannelTotals, UNASSIGNED_CHANNEL_ID } from '../channel-bucket'
import { runPreflightGuardrails, canApprove } from '../preflight'
import { collectingPredictiveData, churnRiskFor } from '../predictive'
import { buildCohortMatrix } from '../cohorts'

describe('v0.7 holdout determinism and transactional bypass', () => {
  test('the same tenant, holdout and subject always land in the same bucket', () => {
    const first = assignHoldoutBucket('t1', 'h1', 's1', 10)
    const second = assignHoldoutBucket('t1', 'h1', 's1', 10)
    expect(first).toBe(second)
  })

  test('transactional, DOI and service mail are never held out', () => {
    expect(holdoutAppliesToPurpose('transactional')).toBe(false)
    expect(holdoutAppliesToPurpose('doi')).toBe(false)
    expect(holdoutAppliesToPurpose('service')).toBe(false)
    expect(shouldSuppressForHoldout({ purpose: 'transactional', bucket: 'holdout' })).toBe(false)
    expect(shouldSuppressForHoldout({ purpose: 'promotional', bucket: 'holdout' })).toBe(true)
  })
})

describe('v0.7 lift statistics', () => {
  test('Welch detects a clear revenue difference', () => {
    const treated = [10, 12, 11, 13, 12, 14, 11, 12]
    const holdout = [4, 5, 3, 4, 5, 4, 3, 4]
    const result = liftFromRevenueSamples(treated, holdout)
    expect(result.method).toBe('welch')
    expect(result.significant).toBe(true)
    expect(result.pValue).not.toBeNull()
    expect(result.ciLow).not.toBeNull()
  })

  test('a z-test on conversion rates returns a p-value', () => {
    const result = twoProportionZTest(40, 100, 10, 100)
    expect(result.method).toBe('z')
    expect(result.pValue).not.toBeNull()
    expect(result.significant).toBe(true)
  })

  test('tiny samples stay insufficient rather than inventing significance', () => {
    expect(welchTTest(sampleMoments([1]), sampleMoments([2])).method).toBe('insufficient')
  })
})

describe('v0.7 Apple MPP STO filter', () => {
  test('opens within 2s of send are filtered and clicks are kept', () => {
    const sentAt = new Date('2026-12-01T10:00:00.000Z')
    const filtered = filterMppOpens([
      { type: 'opened', occurredAt: new Date('2026-12-01T10:00:01.000Z'), sentAt },
      { type: 'opened', occurredAt: new Date('2026-12-01T10:05:00.000Z'), sentAt },
      { type: 'clicked', occurredAt: new Date('2026-12-01T10:06:00.000Z'), sentAt },
    ])
    expect(filtered.filteredMppOpens).toBe(1)
    expect(filtered.genuineOpens).toHaveLength(1)
    expect(filtered.clicks).toHaveLength(1)
    expect(isImmediateMppOpen({ type: 'opened', occurredAt: new Date('2026-12-01T10:00:01.500Z'), sentAt })).toBe(true)
    expect(stoConfidence({ clickCount: 5, genuineOpenCount: 0, minimum: 5 })).toBe('high')
  })
})

describe('v0.7 approval invalidation and publish block', () => {
  test('editing an approved revision returns it to draft', () => {
    expect(editInvalidatesApproval('approved')).toBe(true)
    expect(nextApprovalStatus('approved', 'edit')).toBe('draft')
  })

  test('enterprise review blocks publish without a matching approval', () => {
    expect(publishBlockedByReview({
      enterpriseReview: true,
      status: 'draft',
      approvedRevisionId: null,
      currentRevisionId: '4',
    })).toBe(true)
    expect(publishBlockedByReview({
      enterpriseReview: true,
      status: 'approved',
      approvedRevisionId: '3',
      currentRevisionId: '4',
    })).toBe(true)
    expect(publishBlockedByReview({
      enterpriseReview: false,
      status: 'draft',
      approvedRevisionId: null,
      currentRevisionId: '4',
    })).toBe(false)
  })
})

describe('v0.7 multi-brand NULL channel reconciliation', () => {
  test('unassigned orders keep brand sums equal to the organisation total', () => {
    const reconciled = reconcileChannelTotals([
      { channelId: 'brand-a', amount: 100 },
      { channelId: 'brand-b', amount: 50 },
      { channelId: null, amount: 25 },
    ])
    expect(reconciled.buckets.some((bucket) => bucket.channelId === UNASSIGNED_CHANNEL_ID)).toBe(true)
    expect(brandSumsMatchOrgTotal(reconciled.buckets, 175)).toBe(true)
    expect(reconciled.unassigned).toBe(25)
  })
})

describe('v0.7 preflight and predictive collecting state', () => {
  test('blockers prevent approval', () => {
    const findings = runPreflightGuardrails({
      promotional: true,
      hasUnsubscribeLink: false,
      hasSender: true,
      unresolvedVariables: [],
      emptyCtaLinks: 0,
      missingAltImages: 0,
      brandContrastRatio: 7,
      missingPreheader: false,
      formRequiresConsent: false,
      formHasConsentField: true,
      stockZeroWithoutHide: false,
      stockLow: false,
      audienceSize: 10,
      activeDealGuardOff: false,
      serviceGuardOff: false,
      activeHoldoutPercent: 10,
      defaultLocalePresent: true,
      missingLocaleShare: 0,
      senderBrandMismatch: false,
    })
    expect(findings.blockers.length).toBeGreaterThan(0)
    expect(canApprove(findings, true)).toBe(false)
  })

  test('thin buyer counts collect data instead of scoring zero', () => {
    expect(collectingPredictiveData(5)).toBe(true)
    expect(churnRiskFor({
      orderCount: 1,
      daysSinceLast: 10,
      cycleDays: null,
      projectedAnnualGross: null,
      rfm: null,
      buyerCount: 5,
      recentEngagements: 0,
    }).risk).toBe('insufficient_history')
  })

  test('cohort windows mark incomplete periods as in progress', () => {
    const now = new Date('2026-12-19T00:00:00.000Z')
    const rows = buildCohortMatrix([{
      subjectId: 'c1',
      acquiredAt: new Date('2026-12-01T00:00:00.000Z'),
      orderAts: [new Date('2026-12-01T00:00:00.000Z')],
      revenue: 10,
    }], now)
    expect(rows[0]?.windows.find((cell) => cell.days === 30)?.inProgress).toBe(true)
  })
})
