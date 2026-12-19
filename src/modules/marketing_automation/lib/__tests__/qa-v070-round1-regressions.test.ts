import fs from 'node:fs'
import path from 'node:path'
import { submitForReview } from '../approvals'
import { firstPlacedAtByCustomer } from '../analytics/cohort-acquire'
import { buildCohortMatrix } from '../engine/cohorts'
import { ltvTierFor } from '../engine/predictive'
import { grossPercentile, type ValueBoundaries } from '../engine/rfm'
import { inspectCampaignContent, contrastRatio } from '../preflight-inspect'
import { runPreflightGuardrails } from '../engine/preflight'
import { parseSalesChannelFilter, salesChannelWhere, matchesSalesChannel } from '../channel-filter'
import { UNASSIGNED_CHANNEL_ID } from '../engine/channel-bucket'

const MODULE_ROOT = path.resolve(__dirname, '..', '..')

function read(relative: string): string {
  return fs.readFileSync(path.join(MODULE_ROOT, relative), 'utf8')
}

const SCOPE = { tenantId: '11111111-1111-4111-8111-111111111111', organizationId: '22222222-2222-4222-8222-222222222222' }

describe('v0.7 QA round 1 regressions', () => {
  test('P0-1 submit with a comment assigns an approval id before the comment row', async () => {
    const created: Array<Record<string, unknown>> = []
    const em = {
      findOne: async () => null,
      create: (_entity: unknown, data: Record<string, unknown>) => {
        created.push({ ...data })
        return { ...data }
      },
      persist: () => undefined,
      flush: async () => undefined,
    }
    const approval = await submitForReview(em as never, SCOPE, {
      resourceType: 'campaign',
      resourceId: '33333333-3333-4333-8333-333333333333',
      submittedBy: '44444444-4444-4444-8444-444444444444',
      comment: 'Please review the holiday send',
      now: new Date('2026-12-19T12:00:00.000Z'),
    })
    expect(approval.id).toMatch(/^[0-9a-f-]{36}$/i)
    const comment = created.find((row) => row.body === 'Please review the holiday send')
    expect(comment?.approvalId).toBe(approval.id)
    expect(read('lib/approvals.ts')).toContain('crypto.randomUUID()')
  })

  test('P0-1 / P1-7 duplicate submit while in_review is a 409, not a 500', async () => {
    const em = {
      findOne: async () => ({ status: 'in_review', revisionId: '2' }),
      create: () => ({}),
      persist: () => undefined,
      flush: async () => undefined,
    }
    await expect(submitForReview(em as never, SCOPE, {
      resourceType: 'campaign',
      resourceId: '33333333-3333-4333-8333-333333333333',
      submittedBy: '44444444-4444-4444-8444-444444444444',
      now: new Date(),
    })).rejects.toMatchObject({ status: 409, code: 'marketing_automation.approvals.alreadyInReview' })
    expect(read('commands/approvals.ts')).toContain('409')
    expect(read('api/approvals/submit/route.ts')).toContain('executeMarketingCommand')
  })

  test('P1-2 cohorts group by first placed order, not customer created_at', () => {
    const first = firstPlacedAtByCustomer([
      { customerEntityId: 'a', placedAt: '2026-01-12T00:00:00.000Z' },
      { customerEntityId: 'a', placedAt: '2026-03-02T00:00:00.000Z' },
      { customerEntityId: 'b', placedAt: '2026-04-20T00:00:00.000Z' },
      { customerEntityId: 'c', placedAt: '2026-02-01T00:00:00.000Z', deletedAt: '2026-02-02T00:00:00.000Z' },
    ])
    expect(first.get('a')?.toISOString()).toBe('2026-01-12T00:00:00.000Z')
    expect(first.has('c')).toBe(false)
    const rows = buildCohortMatrix([
      { subjectId: 'a', acquiredAt: first.get('a')!, orderAts: [first.get('a')!, new Date('2026-03-02T00:00:00.000Z')], revenue: 80 },
      { subjectId: 'b', acquiredAt: first.get('b')!, orderAts: [first.get('b')!], revenue: 40 },
    ], new Date('2026-12-19T00:00:00.000Z'))
    expect(rows.map((row) => row.key)).toEqual(['2026-01', '2026-04'])
    const source = read('lib/analytics/cohort-read.ts')
    expect(source).toContain('firstPlacedAtByCustomer')
    expect(source).toContain('deleted_at is null')
    expect(source).not.toContain('created_at from')
  })

  test('P1-3 LTV tiers use shop boundaries and contact lookup is not limited to the top 25', () => {
    const boundaries: ValueBoundaries = {
      recencyDays: [10, 20, 40, 80],
      frequency: [1, 2, 4, 8],
      monetary: [50, 100, 200, 400],
      grossPercentiles: [20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 240, 280, 320, 360, 400, 500, 600, 800, 1000],
      buyerCount: 40,
      computedAt: '2026-12-19T00:00:00.000Z',
    }
    const percentile = grossPercentile(900, boundaries)
    expect(percentile).not.toBeNull()
    expect(ltvTierFor(900, percentile)).toBe('vip')
    expect(ltvTierFor(900, null)).toBe('medium')
    const source = read('lib/analytics/predictive-read.ts')
    expect(source).toContain('grossPercentile(totalGross, boundaries)')
    expect(source).toContain('recentEngagementCount')
    expect(source).not.toContain('recentEngagements: 0')
    expect(source).toContain('computeContactPredictive(em, scope, subjectEntityId')
    expect(source).not.toContain('summary.contacts.find')
    const page = read('backend/marketing/analytics/predictive/page.tsx')
    expect(page).toContain('At-risk contacts')
    expect(page).toContain('createWinBackDraft')
    expect(page).toContain('row.why')
  })

  test('P1-4 sales channel filters include a specific channel and the unassigned bucket', () => {
    expect(parseSalesChannelFilter(null)).toEqual({ mode: 'all' })
    expect(parseSalesChannelFilter('unassigned')).toEqual({ mode: 'unassigned' })
    expect(parseSalesChannelFilter(UNASSIGNED_CHANNEL_ID)).toEqual({ mode: 'unassigned' })
    expect(salesChannelWhere({ mode: 'unassigned' })).toEqual({ salesChannelId: null })
    expect(salesChannelWhere({ mode: 'channel', salesChannelId: 'ch-1' })).toEqual({ salesChannelId: 'ch-1' })
    expect(matchesSalesChannel(null, { mode: 'unassigned' })).toBe(true)
    expect(matchesSalesChannel('ch-1', { mode: 'unassigned' })).toBe(false)
    expect(matchesSalesChannel('ch-1', { mode: 'channel', salesChannelId: 'ch-1' })).toBe(true)
    for (const file of [
      'api/campaigns/route.ts',
      'api/forms/route.ts',
      'api/consents/route.ts',
      'api/brand-kit/route.ts',
      'api/analytics/revenue/route.ts',
    ]) {
      expect(read(file)).toContain('salesChannelId')
    }
    const brands = read('backend/marketing/brands/page.tsx')
    expect(brands).toContain('brandKitName')
    expect(brands).toContain('Dialog')
    expect(brands).not.toContain('accessorKey: \'brandKitId\'')
  })

  test('P1-5 approval review keeps the diff inline and the modal closed by default', () => {
    const page = read('backend/marketing/approvals/[id]/page.tsx')
    expect(page).toContain('useState(false)')
    expect(page).toContain('RevisionDiffPanel')
    expect(page).toContain('Full-screen diff')
    expect(page).not.toContain('useState(true)')
  })

  test('P1-6 STO is a 7×24 heatmap with axis labels and a legend', () => {
    const page = read('backend/marketing/analytics/predictive/page.tsx')
    expect(page).toContain("['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']")
    expect(page).toContain('legendLow')
    expect(page).toContain('TooltipProvider')
    expect(page).not.toContain('grid-cols-8')
  })

  test('P1-7 preflight inspects real campaign content', () => {
    const empty = inspectCampaignContent({
      steps: [{ type: 'send_email', params: { bodyHtml: '<a href="">Buy</a><img src="x.png"><p>{{mystery.token}}</p>' } }],
    })
    expect(empty.hasUnsubscribeLink).toBe(false)
    expect(empty.emptyCtaLinks).toBeGreaterThan(0)
    expect(empty.missingAltImages).toBeGreaterThan(0)
    expect(empty.unresolvedVariables).toContain('mystery.token')
    const findings = runPreflightGuardrails({
      promotional: true,
      hasUnsubscribeLink: empty.hasUnsubscribeLink,
      hasSender: false,
      unresolvedVariables: empty.unresolvedVariables,
      emptyCtaLinks: empty.emptyCtaLinks,
      missingAltImages: empty.missingAltImages,
      brandContrastRatio: contrastRatio('#777777', '#888888'),
      missingPreheader: empty.missingPreheader,
      formRequiresConsent: false,
      formHasConsentField: true,
      stockZeroWithoutHide: false,
      stockLow: false,
      audienceSize: 10,
      activeDealGuardOff: false,
      serviceGuardOff: false,
      activeHoldoutPercent: null,
      defaultLocalePresent: true,
      missingLocaleShare: 0,
      senderBrandMismatch: false,
    })
    const ids = findings.blockers.map((row) => row.id)
    expect(ids).toEqual(expect.arrayContaining(['unsub', 'sender', 'vars', 'cta', 'alt']))
    expect(findings.warnings.some((row) => row.id === 'contrast')).toBe(true)
    const approvals = read('lib/approvals.ts')
    expect(approvals).toContain('inspectCampaignContent')
    expect(approvals).not.toContain('hasUnsubscribeLink: blob.includes')
    expect(approvals).not.toContain('hasSender: true')
    expect(approvals).not.toContain('brandContrastRatio: 7')
  })

  test('P1-8 holdout wizard is a dialog with a real date range, campaign picker and labelled currency axis', () => {
    const page = read('backend/marketing/experiments/page.tsx')
    expect(page).toContain('<Dialog open={creating}')
    expect(page).toContain('onChange={(next) => setRange(next)}')
    expect(page).toContain("scope === 'campaign'")
    expect(page).toContain('campaignPicker')
    expect(page).toContain('axisPerThousand')
    expect(page).toContain('shown.currency')
    expect(page).not.toContain('onChange={() => undefined}')
    expect(read('lib/analytics/lift.ts')).not.toContain("currency: 'PLN'")
  })
})
