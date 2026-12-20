import fs from 'node:fs'
import path from 'node:path'
import { consumeWarmupSlot } from '../../lib/warmup'
import { lockBanditWinner, recalculateBandit } from '../../lib/bandit'
import { claimReferral } from '../../lib/referrals'
import { reviewApproval, submitForReview } from '../../lib/approvals'
import { activateAdSyncRule } from '../../lib/ad-sync'
import { withAdvisoryXactLock } from '@open-mercato/shared/lib/db/advisoryLock'

const COMMANDS_DIR = path.resolve(__dirname, '../../commands')
const MODULE_ROOT = path.resolve(__dirname, '../..')

const NEW_COMMAND_FILES = [
  'approvals.ts',
  'brands.ts',
  'deliverability.ts',
  'drafts.ts',
  'invoice-guard.ts',
  'loyalty.ts',
  'quizzes.ts',
  'referrals.ts',
  'consent-gdpr.ts',
  'ad-sync.ts',
  'bandit.ts',
  'channels.ts',
  'demand.ts',
  'growth.ts',
  'operations.ts',
  'v011.ts',
]

function read(file: string): string {
  return fs.readFileSync(path.join(COMMANDS_DIR, file), 'utf8')
}

describe('atomicity: remaining v0.7–v0.9 commands', () => {
  it('marks every newly migrated command with atomicReplay, buildLog and undo', () => {
    for (const file of NEW_COMMAND_FILES) {
      const source = read(file)
      expect(source).toContain('atomicReplay: true')
      expect(source).toContain('buildLog')
      expect(source).toContain('undo:')
      expect(source).toContain('withMarketingCommandWrite')
    }
  })

  it('keeps GDPR erasure ActionLog-audited even though PII cannot be restored', () => {
    const source = read('consent-gdpr.ts')
    expect(source).toContain("id: 'marketing_automation.gdpr.erase'")
    expect(source).toContain('legal_erasure_irreversible')
    expect(source).toContain('async undo(')
  })
})

describe('atomicity: concurrency helpers on remaining hot paths', () => {
  it('serializes warmup, bandit, referrals and approvals', () => {
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/warmup.ts'), 'utf8')).toContain('withMarketingXactLock')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/bandit.ts'), 'utf8')).toContain('withMarketingXactLock')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/referrals.ts'), 'utf8')).toContain('withMarketingXactLock')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/referrals.ts'), 'utf8')).toContain('isUniqueViolation')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/approvals.ts'), 'utf8')).toContain('withMarketingXactLock')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/consent.ts'), 'utf8')).toContain('withMarketingXactLock')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/ad-sync.ts'), 'utf8')).toContain('withMarketingXactLock')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/ad-sync.ts'), 'utf8')).toContain('ad_sync:')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/ad-sync.ts'), 'utf8')).not.toContain('ad-sync:')
    expect(fs.readFileSync(path.join(COMMANDS_DIR, 'ad-sync.ts'), 'utf8')).toContain('ad_sync:')
    expect(fs.readFileSync(path.join(COMMANDS_DIR, 'ad-sync.ts'), 'utf8')).not.toContain('`ad-sync:')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/gdpr.ts'), 'utf8')).toContain('withMarketingXactLock')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/loyalty.ts'), 'utf8')).toContain('adjustPoints')
    expect(fs.readFileSync(path.join(MODULE_ROOT, 'lib/loyalty.ts'), 'utf8')).toContain('withMarketingXactLock')
  })

  it('exports the locked helpers used by the remaining commands', () => {
    expect(typeof consumeWarmupSlot).toBe('function')
    expect(typeof lockBanditWinner).toBe('function')
    expect(typeof recalculateBandit).toBe('function')
    expect(typeof claimReferral).toBe('function')
    expect(typeof reviewApproval).toBe('function')
    expect(typeof submitForReview).toBe('function')
  })
})

describe('atomicity: ad_sync advisory lock namespace', () => {
  it('accepts ad_sync: and rejects the hyphenated ad-sync: namespace', async () => {
    await expect(withAdvisoryXactLock({} as never, 'ad-sync:rule', async () => 'nope')).rejects.toThrow(TypeError)
    await expect(withAdvisoryXactLock({
      fork: () => {
        throw new Error('namespace-accepted')
      },
    } as never, 'ad_sync:rule', async () => 'ok')).rejects.toThrow('namespace-accepted')
  })

  it('activates an ad-sync rule through the ad_sync: lock path', async () => {
    const scope = { tenantId: 't1', organizationId: 'o1' }
    const rule = {
      id: '11111111-1111-4111-8111-111111111111',
      ...scope,
      status: 'draft',
    }
    const em = {
      findOne: async () => rule,
      flush: async () => undefined,
      transactional: async (cb: (tx: unknown) => Promise<unknown>) => cb(em),
    }
    const activated = await activateAdSyncRule(em as never, scope, rule.id)
    expect(activated?.status).toBe('active')
    expect(rule.status).toBe('active')
  })
})

describe('atomicity: check:concurrency lock-namespace positive control', () => {
  it('flags a hyphenated advisory lock namespace', () => {
    const { checkLockNamespaces } = require('../../../../../scripts/check-concurrency.cjs') as {
      checkLockNamespaces: (file: string, failures: string[]) => void
    }
    const failures: string[] = []
    const fixture = path.join(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'check-lock-')), 'bad-lock.ts')
    fs.writeFileSync(fixture, "withMarketingXactLock(em, `ad-sync:${ruleId}`, async (tx) => tx)\n")
    checkLockNamespaces(fixture, failures)
    expect(failures.some((row) => row.includes('must match'))).toBe(true)
    fs.rmSync(path.dirname(fixture), { recursive: true, force: true })
  })
})

describe('atomicity: check:commands positive control', () => {
  it('flags a mutating route that bypasses CommandBus', () => {
    const { scanRoutes } = require('../../../../../scripts/check-commands.cjs') as {
      scanRoutes: (failures: string[], apiRoot?: string) => void
    }
    const failures: string[] = []
    const fixtureRoot = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'check-commands-'))
    const routeDir = path.join(fixtureRoot, 'unsafe')
    fs.mkdirSync(routeDir)
    fs.writeFileSync(path.join(routeDir, 'route.ts'), 'export async function POST() { return null }\n')
    scanRoutes(failures, fixtureRoot)
    expect(failures.some((row) => row.includes('neither executes CommandBus'))).toBe(true)
    fs.rmSync(fixtureRoot, { recursive: true, force: true })
  })
})
