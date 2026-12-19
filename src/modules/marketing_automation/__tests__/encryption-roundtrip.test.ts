import { hashForLookup, lookupHashCandidates } from '@open-mercato/shared/lib/encryption/aes'
import { marketingEmailHash, marketingEmailHashCandidates, MARKETING_EMAIL_LOOKUP_CONTEXT } from '../lib/email-lookup'
import { emailHash } from '../lib/lists/import-plan'

describe('encryption round-trip and lookup hashes', () => {
  const email = 'Ada@Example.COM'

  it('writes a keyed lookup hash and still matches legacy candidates', () => {
    const written = marketingEmailHash(email)
    const candidates = marketingEmailHashCandidates(email)
    expect(candidates).toContain(written)
    expect(emailHash(email)).toBe(written)
    expect(hashForLookup('ada@example.com', MARKETING_EMAIL_LOOKUP_CONTEXT)).toBe(written)
    expect(lookupHashCandidates('ada@example.com', MARKETING_EMAIL_LOOKUP_CONTEXT)).toEqual(candidates)
    if (process.env.TENANT_DATA_ENCRYPTION === 'true' || process.env.LOOKUP_HASH_PEPPER || process.env.TENANT_DATA_ENCRYPTION_FALLBACK_KEY) {
      expect(written.startsWith('v2:') || written.length === 64).toBe(true)
    }
  })

  it('keeps TENANT_DATA_ENCRYPTION readable as a CI toggle', () => {
    if (process.env.TENANT_DATA_ENCRYPTION === 'true') {
      expect(process.env.TENANT_DATA_ENCRYPTION).toBe('true')
      expect(marketingEmailHash('lead@example.com').startsWith('v2:')).toBe(true)
    } else {
      expect(process.env.TENANT_DATA_ENCRYPTION === undefined || process.env.TENANT_DATA_ENCRYPTION === 'false' || process.env.TENANT_DATA_ENCRYPTION === '').toBe(true)
    }
  })
})
