const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { test } = require('node:test')

const distBase = path.join(__dirname, '../dist/modules/marketing_automation/lib')

async function loadDist(relPath) {
  return import(pathToFileURL(path.join(distBase, relPath)).href)
}

test('split hashing is deterministic, respects recorded choice, and caps nesting at 5', async () => {
  const { flattenSteps, pickVariant, readVariants } = await loadDist('engine/split.js')

  const splitStep = {
    id: 'split-1',
    type: 'split',
    params: {
      variants: [
        { key: 'a', weight: 50, steps: [{ id: 'email-a', type: 'send_email', params: { subject: 'A', html: '<p>A</p>' } }] },
        { key: 'b', weight: 50, steps: [{ id: 'email-b', type: 'send_email', params: { subject: 'B', html: '<p>B</p>' } }] },
        { key: 'dead', weight: 0, steps: [] },
        { key: '  ', weight: 10, steps: [] },
      ],
    },
  }

  const variants = readVariants(splitStep)
  assert.equal(variants.length, 2)

  const first = flattenSteps([splitStep, { id: 'after', type: 'add_tag', params: { tagId: 'done' } }], 'subj-42')
  const second = flattenSteps([splitStep, { id: 'after', type: 'add_tag', params: { tagId: 'done' } }], 'subj-42')
  assert.deepEqual(first, second)
  assert.equal(first.steps.length, 2)
  assert.equal(first.steps[1].id, 'after')

  // Recorded choice overrides hash even if weights change later
  const forced = pickVariant('split-1', 'subj-42', variants, first.variantChoices['split-1'] === 'a' ? 'b' : 'a')
  assert.notEqual(forced.key, first.variantChoices['split-1'])

  // Deep nesting (>5) truncates safely without stack overflow
  let deep = [{ id: 'leaf', type: 'add_tag', params: { tagId: 'leaf' } }]
  for (let i = 0; i < 8; i += 1) {
    deep = [{ id: `s-${i}`, type: 'split', params: { variants: [{ key: 'only', weight: 1, steps: deep }] } }]
  }
  const flattenedDeep = flattenSteps(deep, 'subj-deep')
  assert.equal(flattenedDeep.steps.length, 0)
})

test('matchesAudience vetoes magnitude comparisons on missing/null operands while allowing equality/emptiness', async () => {
  const { matchesAudience } = await loadDist('engine/audience.js')

  const neverBuyer = {
    customer: { id: 'c1', email: 'a@example.com', displayName: 'Alex' },
    tags: [],
    orders: { count: 0, totalGross: 0 },
    score: { points: 0, tierRank: 0 },
    survey: {},
    trigger: {},
  }

  // Never-buyer must NOT match orders.daysSinceLast <= 30
  assert.equal(matchesAudience({ field: 'orders.daysSinceLast', operator: 'lte', value: 30 }, neverBuyer), false)
  assert.equal(matchesAudience({ field: 'orders.daysSinceLast', operator: 'gt', value: 0 }, neverBuyer), false)
  // But equality and emptiness stay expressible
  assert.equal(matchesAudience({ field: 'orders.count', operator: 'eq', value: 0 }, neverBuyer), true)
  assert.equal(matchesAudience({ field: 'orders.daysSinceLast', operator: 'is_empty' }, neverBuyer), true)
  // Survey NPS null veto
  assert.equal(matchesAudience({ field: 'survey.nps', operator: 'lte', value: 6 }, neverBuyer), false)
})

test('planNarrowing obeys superset property and refuses encrypted/derived/never-buyer predicates', async () => {
  const { planNarrowing } = await loadDist('engine/narrowing.js')

  assert.equal(planNarrowing({ field: 'orders.count', operator: 'lte', value: 5 }).qualifier, 'unbounded')
  assert.equal(planNarrowing({ field: 'score.points', operator: 'lte', value: 10 }).qualifier, 'unbounded')
  assert.equal(planNarrowing({ field: 'address.country', operator: 'eq', value: 'PL' }).qualifier, 'unbounded')
  assert.equal(planNarrowing({ field: 'score.tier', operator: 'eq', value: 'gold' }).qualifier, 'unbounded')
  assert.equal(planNarrowing({ field: 'survey.nps', operator: 'lte', value: 6 }).qualifier, 'exact')

  const andPlan = planNarrowing({
    combinator: 'AND',
    rules: [
      { field: 'orders.count', operator: 'gte', value: 1 },
      { field: 'orders.daysSinceLast', operator: 'gte', value: 90 },
    ],
  })
  assert.equal(andPlan.qualifier, 'atMost')
  assert.equal(andPlan.constraints.length, 2)
  assert.deepEqual(andPlan.constraints[1], { kind: 'orders_days_since_last_min', minDays: 89 })
})

test('send gates enforce strict order: consent drops before pause/quiet-hours; preferred hour proposes and quiet hours dispose', async () => {
  const { evaluateSendGates } = await loadDist('engine/policy.js')

  // Unsubscribed always DROPS even during quiet hours and pause
  const unsub = evaluateSendGates({
    now: new Date('2026-12-16T23:00:00Z'),
    suppressedByConsent: true,
    contactPausedUntil: new Date('2026-12-20T00:00:00Z'),
    sentLast24Hours: 0,
    sentLast7Days: 0,
    policy: { quietHoursStart: 22, quietHoursEnd: 8, timeZone: 'UTC' },
  })
  assert.deepEqual(unsub, { action: 'drop', reason: 'unsubscribed' })

  // Preferred hour at 03:00 inside quiet hours 22..08 is overridden by quiet hours to 08:00
  const preferredQuiet = evaluateSendGates({
    now: new Date('2026-12-16T14:00:00Z'),
    suppressedByConsent: false,
    sentLast24Hours: 0,
    sentLast7Days: 0,
    preferredSendHour: 3,
    subjectTimeZone: 'UTC',
    policy: { usePreferredSendHour: true, quietHoursStart: 22, quietHoursEnd: 8, timeZone: 'UTC' },
  })
  assert.equal(preferredQuiet.action, 'defer')
  assert.equal(preferredQuiet.reason, 'preferred_send_hour')
  assert.equal(preferredQuiet.resumeAt.getUTCHours(), 8)
})

test('executor never conflates wait (resumes at index+1) with quiet-hours deferral (resumes at index)', async () => {
  const { executeJourney, previewJourney } = await loadDist('engine/executor.js')

  const steps = [
    { id: 'w1', type: 'wait', params: { durationMinutes: 60 } },
    { id: 'e1', type: 'send_email', params: { subject: 'Hi', html: '<p>Hi</p>' } },
  ]

  const waitOutcome = await executeJourney({
    steps,
    startIndex: 0,
    now: new Date('2026-12-16T10:00:00Z'),
    effects: {
      checkSendGates: async () => ({ action: 'allow' }),
      recordSuppression: async () => {},
      executeStep: async () => {},
    },
  })
  assert.equal(waitOutcome.status, 'waiting')
  assert.equal(waitOutcome.nextStepIndex, 1)
  assert.equal(waitOutcome.nextStepId, 'e1')

  const deferOutcome = await executeJourney({
    steps,
    startIndex: 1,
    now: new Date('2026-12-16T23:00:00Z'),
    effects: {
      checkSendGates: async () => ({ action: 'defer', reason: 'quiet_hours', resumeAt: new Date('2026-12-17T08:00:00Z') }),
      recordSuppression: async () => {},
      executeStep: async () => {},
    },
  })
  assert.equal(deferOutcome.status, 'waiting')
  assert.equal(deferOutcome.nextStepIndex, 1)
  assert.equal(deferOutcome.nextStepId, 'e1')

  // Preview advances virtual clock through wait AND quiet hours and completes
  const preview = await previewJourney({
    steps,
    startAt: new Date('2026-12-16T22:30:00Z'),
    suppressedByConsent: false,
    sentLast24Hours: 0,
    sentLast7Days: 0,
    policy: { quietHoursStart: 22, quietHoursEnd: 8, timeZone: 'UTC' },
  })
  assert.equal(preview.completed, true)
  assert.deepEqual(
    preview.entries.map((entry) => `${entry.stepId}:${entry.status}`),
    ['w1:waiting', 'e1:deferred', 'e1:executed'],
  )
})

test('NPS validator rejects null, A/B winner refuses ties/small samples/mixed currencies, linear attribution splits equally', async () => {
  const { isValidNpsScore, computeNpsSummary, pickSplitWinner, decideAutoWinner, computeLinearAttribution } = await loadDist('engine/analytics-math.js')

  assert.equal(isValidNpsScore(null), false)
  assert.equal(isValidNpsScore(undefined), false)
  assert.equal(isValidNpsScore(''), false)
  assert.equal(isValidNpsScore(0), true)
  assert.equal(isValidNpsScore(10), true)
  assert.equal(isValidNpsScore(11), false)

  assert.deepEqual(computeNpsSummary([10, 9, 8, 5]), {
    responses: 4,
    promoters: 2,
    passives: 1,
    detractors: 1,
    nps: 25,
  })

  assert.equal(
    pickSplitWinner([
      { variantKey: 'a', recipients: 10, uniqueOpens: 5, uniqueClicks: 3 },
      { variantKey: 'b', recipients: 50, uniqueOpens: 20, uniqueClicks: 5 },
    ]).status,
    'insufficient_sample',
  )

  assert.equal(
    pickSplitWinner(
      [
        { variantKey: 'a', recipients: 40, uniqueOpens: 20, uniqueClicks: 10, attributedRevenue: 400, currencyCode: 'EUR' },
        { variantKey: 'b', recipients: 40, uniqueOpens: 20, uniqueClicks: 5, attributedRevenue: 200, currencyCode: 'USD' },
      ],
      { metric: 'revenue' },
    ).status,
    'incomparable_currency',
  )

  const auto = decideAutoWinner([
    { variantKey: 'a', recipients: 100, uniqueOpens: 60, uniqueClicks: 30 },
    { variantKey: 'b', recipients: 100, uniqueOpens: 40, uniqueClicks: 10 },
  ])
  assert.equal(auto.shouldPromote, true)
  assert.equal(auto.winnerKey, 'a')

  const attr = computeLinearAttribution(
    [
      { campaignId: 'c1', subjectEntityId: 's1', clickedAt: new Date('2026-12-10T10:00:00Z') },
      { campaignId: 'c1', subjectEntityId: 's1', clickedAt: new Date('2026-12-11T10:00:00Z') }, // duplicate touch
      { campaignId: 'c2', subjectEntityId: 's1', clickedAt: new Date('2026-12-12T10:00:00Z') },
    ],
    [{ orderId: 'o1', subjectEntityId: 's1', placedAt: new Date('2026-12-13T10:00:00Z'), totalGross: 100, currencyCode: 'USD' }],
    { filterCampaignId: 'c1' },
  )
  assert.deepEqual(attr, [{ campaignId: 'c1', currencyCode: 'USD', attributedRevenue: 50, attributedOrders: 1 }])
})

test('signed tracking tokens pin purpose, block cross-purpose replay, and enforce http(s) redirects', async () => {
  const { signTrackingToken, verifyTrackingToken } = await loadDist('engine/tokens.js')
  const secret = 'test-marketing-tracking-secret-32chars'

  const openToken = signTrackingToken({ p: 'open', t: 't1', o: 'o1', c: 'c1', r: 'r1', s: 's1' }, secret)
  assert.ok(verifyTrackingToken(openToken, 'open', secret))
  assert.equal(verifyTrackingToken(openToken, 'unsubscribe', secret), null)
  assert.equal(verifyTrackingToken(openToken, 'click', secret), null)

  const clickToken = signTrackingToken({ p: 'click', t: 't1', o: 'o1', c: 'c1', r: 'r1', s: 's1', u: 'https://example.com/offer' }, secret)
  assert.equal(verifyTrackingToken(clickToken, 'click', secret)?.u, 'https://example.com/offer')

  assert.throws(() =>
    signTrackingToken({ p: 'click', t: 't1', o: 'o1', c: 'c1', r: 'r1', s: 's1', u: 'javascript:alert(1)' }, secret),
  )
})

test('save-time validators reject trailing waits, cascade cycles, duplicate triggers, and self-referencing score rules', async () => {
  const { validateCampaignGraph, validateScoreRuleExpression } = await loadDist('engine/graph-validation.js')

  const issues = validateCampaignGraph({
    triggers: [
      { kind: 'event', eventId: 'customers.tag.assigned' },
      { kind: 'event', eventId: 'customers.tag.assigned' },
    ],
    steps: [
      { id: 's1', type: 'add_tag', params: { tagId: 'vip' } },
      { id: 's2', type: 'wait', params: { durationMinutes: 60 } },
    ],
  })
  const codes = issues.map((item) => item.code)
  assert.ok(codes.includes('marketing_automation.errors.duplicateTrigger'))
  assert.ok(codes.includes('marketing_automation.errors.trailingWait'))
  assert.ok(codes.includes('marketing_automation.errors.cascadeCycle'))

  assert.equal(
    validateScoreRuleExpression({ field: 'score.points', operator: 'gte', value: 50 }),
    'marketing_automation.errors.scoreRuleSelfReference',
  )
  assert.equal(
    validateScoreRuleExpression({ field: 'segments', operator: 'contains', value: 'vip' }),
    'marketing_automation.errors.scoreRuleSelfReference',
  )
  assert.equal(validateScoreRuleExpression({ field: 'orders.count', operator: 'gte', value: 2 }), null)
})
