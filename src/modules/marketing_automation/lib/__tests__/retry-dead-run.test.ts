import type { EntityManager } from '@mikro-orm/postgresql'
import { retryDeadRun } from '../runs'

/**
 * Reviving a dead run, and the two things that make it safe.
 *
 * `failRun` deliberately keeps a dead run — "a customer stuck mid-journey" stays visible — and until now nothing
 * could unstick them: the row was a gravestone. The retry is the person the dead-letter argument defers to,
 * finally given a button.
 */
const scope = { tenantId: 't1', organizationId: 'o1' }
const now = new Date('2026-10-02T12:00:00.000Z')

function fakeEm(changed: number) {
  const run: Record<string, unknown> | null = changed > 0
    ? { id: 'run-1', tenantId: 't1', organizationId: 'o1', status: 'dead', lastError: 'boom', attempts: 5 }
    : null
  const updates: Array<{ where: Record<string, unknown>; data: Record<string, unknown> }> = []
  const em = {
    findOne: async (_entity: unknown, where: Record<string, unknown>) => {
      updates.push({ where, data: {} })
      if (!run) return null
      if (where.status && where.status !== run.status) return null
      return run
    },
    flush: async () => {
      if (run) updates[updates.length - 1].data = { ...run }
    },
  }
  return { em: em as unknown as EntityManager, updates, run }
}

describe('retryDeadRun', () => {
  it('only ever touches a run that is DEAD', async () => {
    const { em, updates } = fakeEm(1)
    await retryDeadRun(em, scope, 'run-1', now)
    expect(updates[0].where).toMatchObject({ id: 'run-1', status: 'dead', tenantId: 't1', organizationId: 'o1' })
  })

  it('reports whether THIS call was the one that revived it', async () => {
    expect(await retryDeadRun(fakeEm(1).em, scope, 'run-1', now)).toBe(true)
    expect(await retryDeadRun(fakeEm(0).em, scope, 'run-1', now)).toBe(false)
  })

  it('resets the attempt budget rather than continuing it', async () => {
    const { em, run } = fakeEm(1)
    await retryDeadRun(em, scope, 'run-1', now)
    expect(run?.attempts).toBe(0)
  })

  it('puts it where the resume scan looks, and leaves no stale claim', async () => {
    const { em, run } = fakeEm(1)
    await retryDeadRun(em, scope, 'run-1', now)
    expect(run).toMatchObject({ status: 'waiting', resumeAt: now, claimToken: null, claimedAt: null })
  })

  it('keeps the error that explains why it died', async () => {
    const { em, run } = fakeEm(1)
    await retryDeadRun(em, scope, 'run-1', now)
    expect(run?.lastError).toBe('boom')
  })
})
