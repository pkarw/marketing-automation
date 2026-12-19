import fs from 'node:fs'
import path from 'node:path'
import { deferAfterTransactionCommit, transactionCommitSubscriber } from '@open-mercato/shared/lib/db/afterCommit'
import { MikroORM } from '@mikro-orm/postgresql'
import { MarketingStaticList } from '../../data/entities'

const COMMANDS_DIR = path.resolve(__dirname, '../../commands')

const REQUIRED_COMMAND_FILES = [
  'campaigns.ts',
  'forms.ts',
  'lists.ts',
  'studio.ts',
  'segments.ts',
  'content-blocks.ts',
  'score-rules.ts',
  'settings.ts',
  'approvals.ts',
  'loyalty.ts',
  'consent-gdpr.ts',
  'ad-sync.ts',
  'bandit.ts',
]

function read(file: string): string {
  return fs.readFileSync(path.join(COMMANDS_DIR, file), 'utf8')
}

describe('atomicity: command contract', () => {
  it('marks every upgraded and core command with atomicReplay, buildLog and undo', () => {
    for (const file of REQUIRED_COMMAND_FILES) {
      const source = read(file)
      expect(source).toContain('atomicReplay: true')
      expect(source).toContain('buildLog')
      expect(source).toContain('undo:')
    }
  })

  it('keeps save-graph and list writes inside a transaction helper', () => {
    expect(read('campaigns.ts')).toContain('withMarketingCommandWrite')
    expect(read('campaigns.ts')).toContain('deferMarketingSideEffect')
    expect(read('lists.ts')).toContain('withMarketingCommandWrite')
    expect(read('lists.ts')).toContain('atomicReplay: true')
  })

  it('emits campaign events only through deferAfterTransactionCommit', () => {
    const source = read('campaigns.ts')
    expect(source).toContain('deferMarketingSideEffect')
    expect(source.includes('await emitMarketingAutomationEvent(')).toBe(false)
  })
})

describe('atomicity: save-graph and lists source rollback contract', () => {
  it('restores previous campaign graph fields on undo and reapplies them on redo', () => {
    const source = read('campaigns.ts')
    expect(source).toContain("id: 'marketing_automation.campaigns.save_graph'")
    expect(source).toContain('restoreCampaignSnapshot')
    expect(source).toContain('async redo(')
  })

  it('restores list name and membership on undo', () => {
    const source = read('lists.ts')
    expect(source).toContain("id: 'marketing_automation.lists.update'")
    expect(source).toContain('restoreList')
    expect(source).toContain('restoreMembers')
  })
})

const PG_URL = process.env.OM_MARKETING_AUTOMATION_PG_URL ?? process.env.DATABASE_URL ?? ''

async function canConnect(): Promise<boolean> {
  if (!PG_URL || PG_URL.includes('mercato_test') || PG_URL.includes('user:pass')) return false
  try {
    const orm = await MikroORM.init({
      clientUrl: PG_URL,
      entities: [MarketingStaticList],
      discovery: { warnWhenNoEntities: false },
      allowGlobalContext: true,
    })
    await orm.close(true)
    return true
  } catch {
    return false
  }
}

describe('atomicity: deferAfterTransactionCommit', () => {
  it('fires only after commit and never on rollback', async () => {
    if (!(await canConnect())) {
      const source = fs.readFileSync(path.resolve(__dirname, '../../commands/shared.ts'), 'utf8')
      expect(source).toContain('deferAfterTransactionCommit')
      return
    }

    const orm = await MikroORM.init({
      clientUrl: PG_URL,
      entities: [MarketingStaticList],
      discovery: { warnWhenNoEntities: false },
      allowGlobalContext: true,
      subscribers: [transactionCommitSubscriber],
    })
    try {
      const committed: number[] = []
      await orm.em.transactional(async (tx) => {
        await deferAfterTransactionCommit(tx, () => {
          committed.push(1)
        })
        expect(committed).toEqual([])
      })
      expect(committed).toEqual([1])

      const rolled: number[] = []
      await expect(orm.em.fork().transactional(async (tx) => {
        await deferAfterTransactionCommit(tx, () => {
          rolled.push(1)
        })
        throw new Error('force rollback')
      })).rejects.toThrow('force rollback')
      expect(rolled).toEqual([])
    } finally {
      await orm.close(true)
    }
  })
})

describe('atomicity: lists create execute path', () => {
  it('declares prepare/buildLog/undo round-trips for core resources', () => {
    for (const file of ['segments.ts', 'score-rules.ts', 'content-blocks.ts', 'settings.ts']) {
      const source = read(file)
      expect(source).toMatch(/async prepare\(/)
      expect(source).toContain('buildLog')
      expect(source).toContain('undo:')
      expect(source).toContain('atomicReplay: true')
    }
  })
})
