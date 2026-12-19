import { findOneWithDecryption, findWithDecryption } from '@open-mercato/shared/lib/encryption/find'
import { MarketingStaticListMember } from '../data/entities'
import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.join(__dirname, '..')

describe('encrypted field reads go through findWithDecryption', () => {
  it('returns the rows produced by the EntityManager find', async () => {
    const row = { id: 'm1', email: 'ada@example.com', tenantId: 't1', organizationId: 'o1' }
    const em = {
      find: async () => [row],
      findOne: async () => row,
      getMetadata: () => ({ find: () => null }),
    }
    const scope = { tenantId: 't1', organizationId: 'o1' }
    await expect(findWithDecryption(em as never, MarketingStaticListMember, { ...scope }, undefined, scope))
      .resolves.toEqual([row])
    await expect(findOneWithDecryption(em as never, MarketingStaticListMember, { id: 'm1', ...scope }, undefined, scope))
      .resolves.toEqual(row)
  })

  it('keeps TENANT_DATA_ENCRYPTION readable as a CI toggle', () => {
    if (process.env.TENANT_DATA_ENCRYPTION === 'true') {
      expect(process.env.TENANT_DATA_ENCRYPTION).toBe('true')
    } else {
      expect(process.env.TENANT_DATA_ENCRYPTION === undefined || process.env.TENANT_DATA_ENCRYPTION === 'false' || process.env.TENANT_DATA_ENCRYPTION === '').toBe(true)
    }
  })

  it('leaves zero raw EntityManager finds in production module sources', () => {
    const offenders: string[] = []
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          if (entry.name === '__tests__' || entry.name === '__integration__' || entry.name === 'migrations') continue
          walk(full)
          continue
        }
        if (!/\.(ts|tsx)$/.test(entry.name)) continue
        const source = fs.readFileSync(full, 'utf8')
        if (/\.(find|findOne|findOneOrFail|findAndCount)\(\s*[A-Z]/.test(source)) {
          offenders.push(path.relative(MODULE_ROOT, full))
        }
      }
    }
    walk(MODULE_ROOT)
    expect(offenders).toEqual([])
  })
})
