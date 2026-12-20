import fs from 'node:fs'
import path from 'node:path'
import maps, { ENCRYPTION_NON_PII_TABLES } from '../encryption'
import { defaultEncryptionMaps } from '../encryption'

const ENCRYPTED_ENTITY_IDS = [
  'marketing_automation:marketing_survey_prompt',
  'marketing_automation:marketing_campaign_run',
  'marketing_automation:marketing_inbound_request',
  'marketing_automation:marketing_static_list_member',
  'marketing_automation:marketing_form_submission',
  'marketing_automation:marketing_doi_token',
  'marketing_automation:marketing_dispatch_dead_letter',
  'marketing_automation:marketing_portal_message',
  'marketing_automation:marketing_approval_comment',
  'marketing_automation:marketing_sales_reply_pause',
  'marketing_automation:marketing_quiz_session',
  'marketing_automation:marketing_loyalty_ledger',
  'marketing_automation:marketing_gdpr_audit_export',
  'marketing_automation:marketing_ad_sync_connection',
  'marketing_automation:marketing_channel_provider_config',
  'marketing_automation:marketing_ecosystem_connector_config',
  'marketing_automation:marketing_analytics_utm_config',
  'marketing_automation:marketing_ecosystem_delivery',
  'marketing_automation:marketing_esp_webhook_log',
  'marketing_automation:marketing_migration_item',
  'marketing_automation:marketing_shadow_run_entry',
  'marketing_automation:marketing_push_subscription',
]

const ENCRYPTED_CLASSES = [
  'MarketingSurveyPrompt',
  'MarketingCampaignRun',
  'MarketingInboundRequest',
  'MarketingStaticListMember',
  'MarketingFormSubmission',
  'MarketingDoiToken',
  'MarketingDispatchDeadLetter',
  'MarketingPortalMessage',
  'MarketingApprovalComment',
  'MarketingSalesReplyPause',
  'MarketingQuizSession',
  'MarketingLoyaltyLedger',
  'MarketingGdprAuditExport',
  'MarketingAdSyncConnection',
  'MarketingChannelProviderConfig',
  'MarketingEcosystemConnectorConfig',
  'MarketingAnalyticsUtmConfig',
  'MarketingEcosystemDelivery',
  'MarketingEspWebhookLog',
  'MarketingMigrationItem',
  'MarketingShadowRunEntry',
  'MarketingPushSubscription',
]

describe('the module encryption declaration', () => {
  it('covers the survey comment', () => {
    const survey = maps.find((map) => map.entityId === 'marketing_automation:marketing_survey_prompt')
    expect(survey?.fields.map((field) => field.field)).toEqual(['comment'])
  })

  it('covers the trigger payload, and by its column name', () => {
    const run = maps.find((map) => map.entityId === 'marketing_automation:marketing_campaign_run')
    expect(run?.fields.map((field) => field.field)).toEqual(['trigger_context'])
  })

  it('covers the inbound-request body', () => {
    const inboundRequest = maps.find((map) => map.entityId === 'marketing_automation:marketing_inbound_request')
    expect(inboundRequest?.fields.map((field) => field.field)).toEqual(['body'])
  })

  it('covers every v0.7.1 plaintext PII entity', () => {
    expect(defaultEncryptionMaps.map((map) => map.entityId).sort()).toEqual([...ENCRYPTED_ENTITY_IDS].sort())
    const list = maps.find((map) => map.entityId === 'marketing_automation:marketing_static_list_member')
    expect(list?.fields).toEqual([
      expect.objectContaining({ field: 'email', hashField: 'normalized_email_hash', requireKeyedHash: true }),
    ])
    const submission = maps.find((map) => map.entityId === 'marketing_automation:marketing_form_submission')
    expect(submission?.fields.map((field) => field.field).sort()).toEqual(['email', 'payload', 'user_agent'])
  })

  it('never declares the queryable context column or blind-index hashes', () => {
    for (const map of maps) {
      const fields = map.fields.map((field) => field.field)
      expect(fields).not.toContain('context')
      expect(fields).not.toContain('normalized_email_hash')
      expect(fields).not.toContain('email_hash')
      expect(fields).not.toContain('email_hmac')
      expect(fields).not.toContain('token_hash')
    }
  })

  it('names entities by their registered ids, so the maps resolve', () => {
    for (const map of maps) {
      expect(map.entityId.startsWith('marketing_automation:')).toBe(true)
    }
  })

  it('accounts for every module table as encrypted or explicitly non-PII', () => {
    const entities = fs.readFileSync(path.join(__dirname, '../data/entities.ts'), 'utf8')
    const tables = [...entities.matchAll(/tableName: '([^']+)'/g)].map((match) => match[1])
    expect(tables).toHaveLength(87)
    const encryptedTables = new Set([
      'marketing_survey_prompts',
      'marketing_campaign_runs',
      'marketing_inbound_requests',
      'marketing_static_list_members',
      'marketing_form_submissions',
      'marketing_doi_tokens',
      'marketing_dispatch_dead_letters',
      'marketing_portal_messages',
      'marketing_approval_comments',
      'marketing_sales_reply_pauses',
      'marketing_quiz_sessions',
      'marketing_loyalty_ledger',
      'marketing_gdpr_audit_exports',
      'marketing_ad_sync_connections',
      'marketing_channel_provider_configs',
      'marketing_ecosystem_connector_configs',
      'marketing_analytics_utm_configs',
      'marketing_ecosystem_deliveries',
      'marketing_esp_webhook_logs',
      'marketing_migration_items',
      'marketing_shadow_run_entries',
      'marketing_push_subscriptions',
    ])
    for (const table of tables) {
      expect(encryptedTables.has(table) || Boolean(ENCRYPTION_NON_PII_TABLES[table])).toBe(true)
    }
  })

  it('does not read encrypted entities through a raw em.find', () => {
    const root = path.join(__dirname, '..')
    const offenders: string[] = []
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          if (entry.name === '__tests__' || entry.name === '__integration__') continue
          walk(full)
          continue
        }
        if (!entry.name.endsWith('.ts') && !entry.name.endsWith('.tsx')) continue
        const source = fs.readFileSync(full, 'utf8')
        for (const cls of ENCRYPTED_CLASSES) {
          const raw = new RegExp(String.raw`\.(find|findOne|findAndCount)\(\s*${cls}\b`)
          if (raw.test(source)) offenders.push(`${path.relative(root, full)}:${cls}`)
        }
      }
    }
    walk(root)
    expect(offenders).toEqual([])
  })
})
