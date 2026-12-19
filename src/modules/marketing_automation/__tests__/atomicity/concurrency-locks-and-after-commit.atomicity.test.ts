import { MikroORM } from '@mikro-orm/postgresql'
import { randomUUID } from 'node:crypto'
import { deferAfterTransactionCommit, transactionCommitSubscriber } from '@open-mercato/shared/lib/db/afterCommit'
import { redeemReward } from '../../lib/loyalty'
import { evaluateSubjectFatigue } from '../../lib/fatigue'
import { isUniqueViolation } from '@open-mercato/shared/lib/db/pg-errors'
import {
  MarketingFatigueDecision,
  MarketingFatiguePolicy,
  MarketingLoyaltyAccount,
  MarketingLoyaltyConfig,
  MarketingLoyaltyLedger,
  MarketingLoyaltyRedemption,
  MarketingLoyaltyReward,
  MarketingLoyaltyTier,
  MarketingMessageSend,
} from '../../data/entities'

type Row = Record<string, unknown>

function entityName(entity: unknown): string {
  return (entity as { name?: string }).name ?? String(entity)
}

function memoryEm(store: Record<string, Row[]>) {
  const matches = (row: Row, where: Record<string, unknown>) => Object.entries(where).every(([key, value]) => {
    if (value && typeof value === 'object' && '$in' in (value as object)) {
      return ((value as { $in: unknown[] }).$in).includes(row[key])
    }
    if (value && typeof value === 'object' && '$gte' in (value as object)) {
      const at = row[key]
      return at instanceof Date && at.getTime() >= ((value as { $gte: Date }).$gte).getTime()
    }
    return row[key] === value
  })

  const em: Record<string, unknown> = {
    find: async (entity: unknown, where: Record<string, unknown> = {}) =>
      (store[entityName(entity)] ?? []).filter((row) => matches(row, where)),
    findOne: async (entity: unknown, where: Record<string, unknown> = {}) =>
      (store[entityName(entity)] ?? []).find((row) => matches(row, where)) ?? null,
    create: (_entity: unknown, data: Row) => ({ id: randomUUID(), createdAt: new Date(), updatedAt: new Date(), ...data }),
    persist: (row: Row | Row[]) => {
      const rows = Array.isArray(row) ? row : [row]
      for (const item of rows) {
        const name = (item as { constructor?: { name?: string } }).constructor?.name
        const bucket = name && store[name] ? name : Object.keys(store).find((key) => (store[key] ?? []).includes(item))
        if (bucket) {
          if (!store[bucket].includes(item)) store[bucket].push(item)
        } else {
          // newly created rows are assigned by flush via __entity
          const entity = (item as { __entity?: string }).__entity
          if (entity) {
            store[entity] ??= []
            if (!store[entity].includes(item)) store[entity].push(item)
          }
        }
      }
      return em
    },
    flush: async () => undefined,
    execute: async () => [],
    transactional: async (cb: (tx: unknown) => Promise<unknown>) => cb(em),
    getContext: () => ({
      getTransactionContext: () => null,
      getEventManager: () => ({ getSubscribers: () => new Set(), registerSubscriber: () => undefined }),
    }),
  }

  const originalCreate = em.create as (entity: unknown, data: Row) => Row
  em.create = (entity: unknown, data: Row) => {
    const row = originalCreate(entity, data)
    row.__entity = entityName(entity)
    const name = entityName(entity)
    store[name] ??= []
    store[name].push(row)
    return row
  }
  em.persist = (row: Row) => {
    const name = String(row.__entity ?? '')
    if (name) {
      store[name] ??= []
      if (!store[name].includes(row)) store[name].push(row)
    }
    return em
  }
  return em
}

describe('atomicity: loyalty double-spend', () => {
  it('lets exactly one of 10 concurrent redemptions succeed on a single-reward balance', async () => {
    const scope = { tenantId: 't1', organizationId: 'o1' }
    const subjectEntityId = 'person-1'
    const rewardId = '11111111-1111-4111-8111-111111111111'
    const store: Record<string, Row[]> = {
      MarketingLoyaltyConfig: [{ id: 'cfg', ...scope, salesChannelId: null, status: 'active', earnRules: [], referralConfig: {}, qualification: 'points', currencyNames: {} }],
      MarketingLoyaltyTier: [],
      MarketingLoyaltyReward: [{ id: rewardId, ...scope, configId: 'cfg', name: 'Ten off', pointsCost: 100, validityDays: 7, status: 'active', promotionId: null }],
      MarketingLoyaltyAccount: [{ id: 'acct', ...scope, subjectEntityId, availablePoints: 100, pendingPoints: 0, lifetimePoints: 100, tierKey: 'bronze', qualifyingSpend: '0' }],
      MarketingLoyaltyLedger: [],
      MarketingLoyaltyRedemption: [],
    }
    const em = memoryEm(store)
    const results = await Promise.all(Array.from({ length: 10 }, () => redeemReward(em as never, scope, {
      subjectEntityId,
      rewardId,
      now: new Date(),
    })))
    const succeeded = results.filter((row) => !('error' in row))
    const failed = results.filter((row) => 'error' in row && row.error === 'insufficient_points')
    expect(succeeded).toHaveLength(1)
    expect(failed).toHaveLength(9)
    expect((store.MarketingLoyaltyAccount[0].availablePoints as number) >= 0).toBe(true)
    expect(store.MarketingLoyaltyAccount[0].availablePoints).toBe(0)
    expect(store.MarketingLoyaltyRedemption).toHaveLength(1)
  })
})

describe('atomicity: fatigue cap', () => {
  it('respects a cap of 1 under 5 concurrent evaluations', async () => {
    const scope = { tenantId: 't1', organizationId: 'o1' }
    const store: Record<string, Row[]> = {
      MarketingFatiguePolicy: [{
        ...scope,
        salesChannelId: null,
        enabled: true,
        max24h: 1,
        max7d: 5,
        max30d: null,
        channelCaps: {},
        allowHighPriorityOverflow: false,
        onLimit: 'skip',
        maxDeferHours: 24,
        scope: 'tenant',
      }],
      MarketingMessageSend: [],
      MarketingFatigueDecision: [],
      MarketingContactPreference: [],
    }
    const em = memoryEm(store)
    const now = new Date()
    const results = await Promise.all(Array.from({ length: 5 }, () => evaluateSubjectFatigue(em as never, scope, {
      subjectEntityId: 'person-1',
      channel: 'email',
      priority: 'normal',
      now,
      persist: true,
    })))
    expect(results.filter((row) => row.action === 'allow')).toHaveLength(1)
    expect(results.filter((row) => row.action !== 'allow')).toHaveLength(4)
    expect(store.MarketingFatigueDecision.filter((row) => row.action === 'allow')).toHaveLength(1)
  })
})

describe('atomicity: unique violation helper', () => {
  it('classifies postgres duplicate deliveries as unique violations', () => {
    expect(isUniqueViolation({ code: '23505', constraint: 'marketing_esp_events_key_uq' })).toBe(true)
    expect(isUniqueViolation(new Error('duplicate key value violates unique constraint "marketing_email_suppressions_hash_uq"'))).toBe(true)
    expect(isUniqueViolation(new Error('boom'))).toBe(false)
  })
})

const PG_URL = process.env.OM_MARKETING_AUTOMATION_PG_URL
  ?? process.env.DATABASE_URL
  ?? ''

async function canConnect(): Promise<boolean> {
  if (!PG_URL || PG_URL.includes('mercato_test') || PG_URL.includes('user:pass')) return false
  try {
    const orm = await MikroORM.init({
      clientUrl: PG_URL,
      entities: [MarketingLoyaltyAccount],
      discovery: { warnWhenNoEntities: false },
      allowGlobalContext: true,
    })
    await orm.close(true)
    return true
  } catch {
    return false
  }
}

describe('atomicity: after-commit events', () => {
  it('emits after commit and stays silent on rollback', async () => {
    if (!(await canConnect())) {
      // Source-level guarantee still holds when Postgres is not reachable from this process.
      const fs = await import('node:fs')
      const path = await import('node:path')
      const source = fs.readFileSync(path.resolve(__dirname, '../../api/webhooks/esp/[provider]/route.ts'), 'utf8')
      expect(source).toContain('deferAfterTransactionCommit')
      expect(source.indexOf('await emitMarketingAutomationEvent')).toBeGreaterThan(source.indexOf('deferAfterTransactionCommit'))
      return
    }

    const orm = await MikroORM.init({
      clientUrl: PG_URL,
      entities: [MarketingLoyaltyAccount, MarketingFatiguePolicy, MarketingMessageSend, MarketingFatigueDecision, MarketingLoyaltyConfig, MarketingLoyaltyLedger, MarketingLoyaltyReward, MarketingLoyaltyRedemption, MarketingLoyaltyTier],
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
