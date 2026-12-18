import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { resolvePreferencesUrl } from '../preferences-link'

const originalEnv = { ...process.env }

afterEach(() => {
  process.env = { ...originalEnv }
})

describe('resolvePreferencesUrl', () => {
  test('builds the portal page from the organization slug', async () => {
    process.env.APP_URL = 'https://shop.example'
    const em = {
      getConnection: () => ({
        execute: async () => [{ slug: 'nordic' }],
      }),
    }
    await expect(resolvePreferencesUrl(em as never, { tenantId: 't', organizationId: 'o' }))
      .resolves.toBe('https://shop.example/nordic/portal/marketing-preferences')
  })

  test('a lookup that throws does not fail the send that asked for the link', async () => {
    process.env.APP_URL = 'https://shop.example'
    const em = { getConnection: () => { throw new Error('no connection') } }
    await expect(resolvePreferencesUrl(em as never, { tenantId: 't', organizationId: 'o' })).resolves.toBeNull()
  })

  test('returns null when the organization has no slug, rather than a link that 404s', async () => {
    process.env.APP_URL = 'https://shop.example'
    const em = {
      getConnection: () => ({
        execute: async () => [{ slug: null }],
      }),
    }
    await expect(resolvePreferencesUrl(em as never, { tenantId: 't', organizationId: 'o' })).resolves.toBeNull()
  })
})

describe('every email path asks for the preference centre', () => {
  const root = join(__dirname, '..', '..')

  test('preview, test send and the real send pass the resolved URL into renderEmail', () => {
    const files = [
      'api/campaigns/[id]/render/route.ts',
      'api/campaigns/[id]/test-send/route.ts',
      'steps/send-email.ts',
    ]
    for (const file of files) {
      const source = readFileSync(join(root, file), 'utf8')
      expect(source).toContain('resolvePreferencesUrl')
      expect(source).toContain('preferencesUrl:')
    }
  })
})
