const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { test } = require('node:test')
const ts = require('typescript')
const { build } = require('../build.cjs')

const EXPECTED_ENTITIES = [
  'MarketingCampaign',
  'MarketingCampaignTrigger',
  'MarketingCampaignRun',
  'MarketingDispatchDeadLetter',
  'MarketingMessageSend',
  'MarketingMessageSendEvent',
  'MarketingCustomerScoreEntry',
  'MarketingConsent',
  'MarketingConsentEvent',
  'MarketingSurveyPrompt',
  'MarketingContentBlock',
  'MarketingInboundHook',
  'MarketingCampaignRevision',
  'MarketingJobRun',
  'MarketingInboundRequest',
  'MarketingReferralCode',
  'MarketingReferralRedemption',
  'MarketingSegment',
  'MarketingSegmentSnapshot',
  'MarketingProductWatch',
  'MarketingContactPreference',
  'MarketingValueBoundaries',
  'MarketingScoreRule',
  'MarketingSubjectErasure',
  'MarketingEmailIndex',
  'MarketingBrandKit',
  'MarketingRunWait',
  'MarketingEmailTemplate',
  'MarketingStaticList',
  'MarketingStaticListMember',
  'MarketingForm',
  'MarketingFormSubmission',
  'MarketingDoiToken',
  'MarketingEmailSuppression',
  'MarketingEspEvent',
  'MarketingRfmSnapshot',
  'MarketingSalesReplyPause',
  'MarketingIssuedCoupon',
  'MarketingPortalMessage',
  'MarketingStaffPushThrottle',
  'MarketingHoldoutGroup',
  'MarketingHoldoutAssignment',
  'MarketingCampaignApproval',
  'MarketingApprovalComment',
  'MarketingPredictiveDailySnapshot',
  'MarketingQuizConfig',
  'MarketingQuizSession',
  'MarketingLoyaltyConfig',
  'MarketingLoyaltyTier',
  'MarketingLoyaltyReward',
  'MarketingLoyaltyAccount',
  'MarketingLoyaltyLedger',
  'MarketingLoyaltyRedemption',
  'MarketingGrowthRecommendation',
  'MarketingFatiguePolicy',
  'MarketingFatigueDecision',
  'MarketingInvoiceGuardPolicy',
  'MarketingInvoiceGuardState',
  'MarketingBanditState',
  'MarketingBanditWeightLog',
  'MarketingDomainWarmupPlan',
  'MarketingDomainWarmupDailyLog',
  'MarketingSunsetPolicy',
  'MarketingSunsetState',
  'MarketingGdprAuditExport',
  'MarketingAdSyncConnection',
  'MarketingAdSyncRule',
  'MarketingAdSyncMembership',
  'MarketingAdSyncRun',
  'MarketingChannelProviderConfig',
  'MarketingEcosystemConnectorConfig',
  'MarketingAnalyticsUtmConfig',
  'MarketingEcosystemDelivery',
  'MarketingSdkExtensionOverride',
  'MarketingIdempotencyKey',
  'MarketingEspWebhookLog',
  'MarketingTemplateRevision',
  'MarketingMigrationRun',
  'MarketingMigrationItem',
  'MarketingJourneyVersion',
  'MarketingShadowRunEntry',
  'MarketingSenderPool',
  'MarketingCircuitBreakerEvent',
  'MarketingPlaybookInstall',
  'MarketingPushSubscription',
  'MarketingWhatsappTemplate',
  'MarketingSlaSnapshot',
]

test('package.json satisfies create-mercato-module and marketplace metadata contract', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '../package.json'), 'utf8'))
  assert.equal(manifest.name, '@piotrkarwatka/marketing-automation')
  assert.equal(manifest.license, 'MIT')
  assert.equal(manifest.type, 'module')
  assert.equal(manifest.main, './dist/index.js')
  assert.deepEqual(manifest.mercatoModule, { id: 'marketing_automation', formatVersion: 1 })
  assert.ok(manifest.keywords.includes('open-mercato'))
  assert.ok(manifest.keywords.includes('open-mercato-module'))
  assert.ok(manifest.description.length >= 20 && manifest.description.length <= 140)
  assert.equal(manifest.exports['.'].default, './dist/index.js')
  assert.equal(manifest.exports['./*.ts'].default, './dist/*.js')
})

test('packed entity source remains discoverable by the host entity-id generator', () => {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'marketing-automation-build-')))
  try {
    fs.copyFileSync(path.join(__dirname, '../package.json'), path.join(root, 'package.json'))
    fs.cpSync(path.join(__dirname, '../src'), path.join(root, 'src'), { recursive: true })
    build(root)

    const entityFile = path.join(root, 'dist/modules/marketing_automation/data/entities.ts')
    assert.ok(fs.existsSync(entityFile), 'dist must include the TypeScript entity convention file')
    const source = ts.createSourceFile(entityFile, fs.readFileSync(entityFile, 'utf8'), ts.ScriptTarget.Latest, true)
    const names = source.statements
      .filter(
        (node) =>
          ts.isClassDeclaration(node) &&
          node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword),
      )
      .map((node) => node.name.text)
    assert.deepEqual(names, EXPECTED_ENTITIES)
    assert.ok(fs.existsSync(path.join(root, 'dist/modules/marketing_automation/data/entities.js')))
    assert.ok(fs.existsSync(path.join(root, 'dist/modules/marketing_automation/index.js')))
    assert.ok(fs.existsSync(path.join(root, 'types/index.ts')))
    assert.ok(fs.existsSync(path.join(root, 'dist/modules/marketing_automation/i18n/en.json')))
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
