const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const crypto = require('node:crypto')

const ROOT = path.resolve(__dirname, '..')
const DIST_LIB = path.join(ROOT, 'dist', 'modules', 'marketing_automation', 'lib')

async function loadDist(relPath) {
  return import(pathToFileURL(path.join(DIST_LIB, relPath)).href)
}

test('A/B split routes subjects deterministically and flattens chosen lane', async () => {
  const split = await loadDist('engine/split.js')
  const step = split.makeSplitStep('split-1', ['a', 'b'])
  const v1 = split.selectVariant(step, 'customer-42')
  const v2 = split.selectVariant(step, 'customer-42')
  assert.ok(v1)
  assert.equal(v1.key, v2.key)

  const populated = split.writeVariants(step, [
    { key: 'a', weight: 50, steps: [{ id: 's-a', type: 'send_email', params: { subject: 'Variant A' } }] },
    { key: 'b', weight: 50, steps: [{ id: 's-b', type: 'send_email', params: { subject: 'Variant B' } }] },
  ])
  const flat = split.flattenSteps([populated], 'customer-42')
  assert.equal(flat.length, 1)
  assert.ok(flat[0].id === 's-a' || flat[0].id === 's-b')

  const lanes = split.describeLanes([populated])
  assert.equal(lanes.length, 2)
})

test('Deliverability circuit breaker ignores small samples and trips on sustained failures', async () => {
  const { evaluateBreaker } = await loadDist('engine/deliverability.js')

  assert.deepEqual(evaluateBreaker({ sent: 1, failed: 5 }), {
    trip: false,
    reason: 'too_few_attempts',
  })
  assert.deepEqual(evaluateBreaker({ sent: 19, failed: 1 }), {
    trip: false,
    reason: 'within_tolerance',
  })
  const tripped = evaluateBreaker({ sent: 12, failed: 8 })
  assert.equal(tripped.trip, true)
  assert.equal(tripped.failureRate, 0.4)
  assert.equal(tripped.attempts, 20)
})

test('Loyalty tiers normalize and resolve score thresholds', async () => {
  const { normalizeTierThresholds, resolveTier } = await loadDist('engine/tiers.js')

  const ladder = normalizeTierThresholds([
    { key: 'gold', minPoints: 500 },
    { key: 'bronze', minPoints: 0 },
    { key: 'silver', minPoints: 100 },
  ])
  assert.deepEqual(ladder.map((t) => t.key), ['bronze', 'silver', 'gold'])
  assert.equal(resolveTier(0, ladder).key, 'bronze')
  assert.equal(resolveTier(250, ladder).key, 'silver')
  assert.equal(resolveTier(500, ladder).key, 'gold')
  assert.equal(resolveTier(-5, ladder).key, null)
})

test('RFM quintile scoring inverts recency and scales frequency & monetary ascending', async () => {
  const { computeRfm, ascendingBucket, descendingBucket } = await loadDist('engine/rfm.js')

  assert.equal(ascendingBucket(10, [5, 15, 25, 40]), 2)
  assert.equal(descendingBucket(3, [7, 14, 30, 60]), 5)

  const boundaries = {
    recencyDays: [7, 14, 30, 60],
    frequency: [1, 2, 4, 8],
    monetary: [50, 150, 400, 1000],
    grossPercentiles: Array.from({ length: 19 }, (_, idx) => (idx + 1) * 100),
    buyerCount: 100,
    computedAt: '2026-12-01T00:00:00Z',
  }
  const vip = computeRfm(
    { count: 10, totalGross: 1500, daysSinceLast: 2 },
    boundaries,
  )
  assert.ok(vip)
  assert.equal(vip.recency, 5)
  assert.equal(vip.frequency, 5)
  assert.equal(vip.monetary, 5)
  assert.equal(vip.cell, '555')
})

test('Frequency caps, quiet hours, and pause gates enforce contact preferences', async () => {
  const gates = await loadDist('engine/gates.js')

  assert.equal(gates.isFrequencyCapped(3, { maxMessages: 3, windowHours: 168 }), true)
  assert.equal(gates.isFrequencyCapped(2, { maxMessages: 3, windowHours: 168 }), false)

  const now = new Date('2026-12-16T22:30:00Z')
  assert.equal(
    gates.isWithinQuietHours({ startHour: 22, endHour: 8 }, 'UTC', now),
    true,
  )
  assert.equal(
    gates.isWithinQuietHours({ startHour: 22, endHour: 8 }, 'UTC', new Date('2026-12-16T12:00:00Z')),
    false,
  )

  assert.equal(gates.isPaused({ pausedUntil: new Date('2026-12-20T00:00:00Z') }, now), true)
  assert.equal(gates.isPaused({ pausedUntil: new Date('2026-12-10T00:00:00Z') }, now), false)
})

test('Price drop decision respects minimum drop percent and cooldown window', async () => {
  const { decidePriceDrop } = await loadDist('engine/price-watch.js')
  const now = new Date('2026-12-16T12:00:00Z')

  assert.deepEqual(
    decidePriceDrop({ watchedPriceGross: '100.00', currentPriceGross: null, notifiedAt: null, now }),
    { fire: false, reason: 'no_current_price' },
  )
  assert.deepEqual(
    decidePriceDrop({ watchedPriceGross: '100.00', currentPriceGross: '98.00', notifiedAt: null, now }),
    { fire: false, reason: 'too_small' },
  )
  const dropped = decidePriceDrop({
    watchedPriceGross: '100.00',
    currentPriceGross: '80.00',
    notifiedAt: null,
    now,
  })
  assert.equal(dropped.fire, true)
  assert.equal(dropped.dropPercent, 20)

  const cooling = decidePriceDrop({
    watchedPriceGross: '100.00',
    currentPriceGross: '80.00',
    notifiedAt: new Date('2026-12-15T12:00:00Z'),
    now,
  })
  assert.deepEqual(cooling, { fire: false, reason: 'cooling_down' })
})

test('Lead routing assigns least-loaded rep deterministically and preserves existing owners', async () => {
  const { chooseAssignee } = await loadDist('engine/lead-routing.js')

  assert.deepEqual(
    chooseAssignee({ pool: ['rep-b', 'rep-a'], load: { 'rep-a': 2, 'rep-b': 2 } }),
    { assign: true, userId: 'rep-a' },
  )
  assert.deepEqual(
    chooseAssignee({ pool: ['rep-b', 'rep-a'], load: { 'rep-a': 5, 'rep-b': 1 } }),
    { assign: true, userId: 'rep-b' },
  )
  assert.deepEqual(
    chooseAssignee({ pool: ['rep-a'], load: {}, currentOwnerUserId: 'rep-existing' }),
    { assign: false, reason: 'already_owned' },
  )
})

test('Referral codes, HTML interpolation, and PII email redaction behave safely', async () => {
  const ref = await loadDist('engine/referral-code.js')
  const redact = await loadDist('redact.js')
  const { interpolate } = await loadDist('interpolate.js')

  const code = ref.generateReferralCode((n) => crypto.randomBytes(n))
  assert.equal(code.length, ref.REFERRAL_CODE_LENGTH)
  assert.equal(ref.isValidReferralCode(code), true)
  assert.equal(ref.normalizeReferralCode(`  ${code.toLowerCase()}  `), code)
  assert.equal(
    ref.referralUrlFor('https://shop.example.com/?ref={code}', code),
    `https://shop.example.com/?ref=${code}`,
  )

  assert.equal(
    redact.redactEmails('Contact alice@example.com for help'),
    `Contact ${redact.REDACTED_EMAIL} for help`,
  )
  assert.equal(
    interpolate('Hello {{customer.firstName}}!', { customer: { firstName: '<script>' } }, 'html'),
    'Hello &lt;script&gt;!',
  )
})

test('v0.7 holdout assignment is deterministic and never holds transactional mail', async () => {
  const holdout = await loadDist('engine/holdout.js')
  const first = holdout.assignHoldoutBucket('tenant', 'holdout', 'subject', 10)
  const second = holdout.assignHoldoutBucket('tenant', 'holdout', 'subject', 10)
  assert.equal(first, second)
  assert.equal(holdout.shouldSuppressForHoldout({ purpose: 'doi', bucket: 'holdout' }), false)
  assert.equal(holdout.shouldSuppressForHoldout({ purpose: 'promotional', bucket: 'holdout' }), true)
})

test('v0.7 lift stats, MPP filter, approval invalidation and channel reconciliation', async () => {
  const lift = await loadDist('engine/lift-stats.js')
  const mpp = await loadDist('engine/mpp.js')
  const approval = await loadDist('engine/approval.js')
  const channels = await loadDist('engine/channel-bucket.js')
  const welch = lift.liftFromRevenueSamples([12, 11, 13, 12, 14, 11], [3, 4, 3, 5, 4, 3])
  assert.equal(welch.method, 'welch')
  assert.equal(welch.significant, true)
  const z = lift.twoProportionZTest(40, 80, 8, 80)
  assert.equal(z.method, 'z')
  const sentAt = new Date('2026-12-01T10:00:00.000Z')
  const filtered = mpp.filterMppOpens([
    { type: 'opened', occurredAt: new Date('2026-12-01T10:00:01.000Z'), sentAt },
    { type: 'clicked', occurredAt: new Date('2026-12-01T10:04:00.000Z'), sentAt },
  ])
  assert.equal(filtered.filteredMppOpens, 1)
  assert.equal(approval.nextApprovalStatus('approved', 'edit'), 'draft')
  assert.equal(approval.publishBlockedByReview({
    enterpriseReview: true,
    status: 'draft',
    approvedRevisionId: null,
    currentRevisionId: '2',
  }), true)
  const reconciled = channels.reconcileChannelTotals([
    { channelId: 'a', amount: 10 },
    { channelId: null, amount: 5 },
  ])
  assert.equal(channels.brandSumsMatchOrgTotal(reconciled.buckets, 15), true)
})
