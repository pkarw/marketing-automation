import fs from 'node:fs'
import path from 'node:path'
import { defaultEncryptionMaps } from '../encryption'

const MIGRATION = path.join(
  __dirname,
  '../migrations/Migration20261226130000_marketing_v100_encryption_backfill.ts',
)

describe('encryption-backfill-check', () => {
  it('ships a forward-only backfill for every encryption map', () => {
    const source = fs.readFileSync(MIGRATION, 'utf8')
    expect(source).toContain('buildEncryptionMapBackfillSql')
    expect(source).toContain('defaultEncryptionMaps')
    expect(source).toMatch(/override async down\(\): Promise<void> \{\s*\/\/ Forward-only/)
    expect(source).not.toMatch(/this\.addSql\([^)]*delete/i)
    for (const map of defaultEncryptionMaps) {
      expect(map.fields.length).toBeGreaterThan(0)
    }
    expect(defaultEncryptionMaps).toHaveLength(22)
  })
})
