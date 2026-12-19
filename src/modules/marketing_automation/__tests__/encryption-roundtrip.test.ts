import { hashForLookup, lookupHashCandidates } from '@open-mercato/shared/lib/encryption/aes'
import {
  marketingEmailLookupCandidates,
  marketingEmailLookupHash,
  normalizeMarketingEmail,
} from '../lib/email-lookup'
import { planCsvImport } from '../lib/lists/import-plan'
import fs from 'node:fs'
import path from 'node:path'

describe('encryption round-trip and lookup hashes', () => {
  const email = 'Ada@Example.COM'

  it('writes a context-free lookup hash that matches the host subscriber', () => {
    const written = marketingEmailLookupHash(email)
    const candidates = marketingEmailLookupCandidates(email)
    expect(written).toBe(hashForLookup(normalizeMarketingEmail(email)))
    expect(candidates).toContain(written)
    expect(lookupHashCandidates(normalizeMarketingEmail(email))).toEqual(candidates)
    expect(written).not.toBe(hashForLookup(normalizeMarketingEmail(email), 'marketing_automation:email'))
    if (process.env.TENANT_DATA_ENCRYPTION === 'true' || process.env.LOOKUP_HASH_PEPPER || process.env.TENANT_DATA_ENCRYPTION_FALLBACK_KEY) {
      expect(written.startsWith('v2:') || written.length === 64).toBe(true)
    }
  })

  it('keeps CSV planning free of encryption imports', () => {
    const source = fs.readFileSync(path.join(__dirname, '../lib/lists/import-plan.ts'), 'utf8')
    expect(source).not.toMatch(/from ['"][^'"]*(email-lookup|@open-mercato\/shared\/lib\/encryption|node:)/)
    const plan = planCsvImport('email\nada@example.com')
    expect(plan.rows[0]?.email).toBe('ada@example.com')
    expect(plan.errors).toBe(0)
  })

  it('keeps TENANT_DATA_ENCRYPTION readable as a CI toggle', () => {
    if (process.env.TENANT_DATA_ENCRYPTION === 'true') {
      expect(process.env.TENANT_DATA_ENCRYPTION).toBe('true')
      expect(marketingEmailLookupHash('lead@example.com').startsWith('v2:')).toBe(true)
    } else {
      expect(process.env.TENANT_DATA_ENCRYPTION === undefined || process.env.TENANT_DATA_ENCRYPTION === 'false' || process.env.TENANT_DATA_ENCRYPTION === '').toBe(true)
    }
  })
})
