import fs from 'node:fs'
import path from 'node:path'
import { checkPrivacyCoverage } from '@open-mercato/shared/modules/privacy-coverage'
import { validateDataExitDeclaration } from '@open-mercato/shared/modules/data-exit'
import { validatePrivacyDeclaration } from '@open-mercato/shared/modules/privacy'
import privacy from '../privacy'
import dataExit from '../data-exit'
import { defaultEncryptionMaps, ENCRYPTION_NON_PII_TABLES } from '../encryption'

const MODULE_ROOT = path.join(__dirname, '..')
const ENTITIES = fs.readFileSync(path.join(MODULE_ROOT, 'data/entities.ts'), 'utf8')
const TABLES = [...ENTITIES.matchAll(/tableName: '([^']+)'/g)].map((match) => match[1])

function entityIdsFromEntities(): Map<string, string> {
  const map = new Map<string, string>()
  const blocks = ENTITIES.split(/\n@Entity\(\{ tableName: '/).slice(1)
  for (const block of blocks) {
    const table = block.slice(0, block.indexOf("'"))
    const cls = block.match(/export class (\w+)/)?.[1] ?? ''
    const rest = cls.startsWith('Marketing') ? cls.slice('Marketing'.length) : cls
    const snake = rest.replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/([A-Z])([A-Z][a-z])/g, '$1_$2').toLowerCase()
    map.set(table, `marketing_automation:marketing_${snake}`)
  }
  return map
}

describe('privacy, data-exit and encryption coverage', () => {
  it('keeps privacy.ts import-light', () => {
    const source = fs.readFileSync(path.join(MODULE_ROOT, 'privacy.ts'), 'utf8')
    expect(source).toMatch(/from '@open-mercato\/shared\/modules\/privacy'/)
    expect(source).not.toMatch(/from '\.\//)
    expect(source).not.toMatch(/entities/)
  })

  it('validates the privacy and data-exit declarations', () => {
    expect(() => validatePrivacyDeclaration('marketing_automation', privacy)).not.toThrow()
    expect(() => validateDataExitDeclaration('marketing_automation', dataExit)).not.toThrow()
  })

  it('maps every ORM table in privacy.ts', async () => {
    const report = await checkPrivacyCoverage({
      moduleRoots: [path.join(MODULE_ROOT, '..')],
      requirePrivacyFile: true,
      requireRetentionPolicy: true,
      loadDeclaration: async () => privacy,
    })
    expect(report.violations).toEqual([])
    expect(report.ok).toBe(true)
    expect(TABLES).toHaveLength(87)

    const claimed = new Set(privacy.dataClasses.flatMap((entry) => entry.tables))
    const exempt = new Set(Object.keys(privacy.exemptTables ?? {}))
    for (const table of TABLES) {
      expect(claimed.has(table) || exempt.has(table)).toBe(true)
    }
  })

  it('covers every table in data-exit.ts', () => {
    const excluded = new Set(Object.keys(dataExit.exclude ?? {}))
    const gdpr = new Set(Object.keys(dataExit.gdprReturn?.entities ?? {}))
    const ids = entityIdsFromEntities()
    for (const table of TABLES) {
      const entityId = ids.get(table) ?? ''
      expect(gdpr.has(entityId)).toBe(true)
      if (excluded.has(entityId)) {
        expect(dataExit.exclude?.[entityId]?.reason.length).toBeGreaterThan(0)
      }
    }
    expect(dataExit.denyFields?.['marketing_automation:marketing_inbound_hook']).toContain('signing_secret')
    expect(dataExit.denyFields?.['marketing_automation:marketing_campaign_run']).toContain('trigger_context')
    expect(dataExit.denyFields?.['marketing_automation:marketing_email_suppression']).toContain('email_hash')
  })

  it('covers every table in encryption maps or the non-PII exclusion list', () => {
    const encrypted = new Set([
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
    expect(defaultEncryptionMaps).toHaveLength(22)
    for (const table of TABLES) {
      expect(encrypted.has(table) || Boolean(ENCRYPTION_NON_PII_TABLES[table])).toBe(true)
    }
  })
})
