import { isPaused, isSnoozed } from '../gates'
import { explainDelivery } from '../explain'
import { recordSnoozeAudit } from '../../snooze'
import { countServiceGuardSubjects } from '../../service-guard-read'
import type { SubjectDocument } from '../types'

const NOW = new Date('2026-12-19T12:00:00.000Z')
const logger = { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} }

const subject = (): SubjectDocument => ({
  customer: { id: 'c1', email: 'a@example.com', displayName: 'Ada', createdAt: null, locale: null },
  tags: [],
  orders: { count: 1, totalGross: 10, skus: [], categories: [], channels: [] },
  rfm: null,
  value: null,
  score: { points: 0, tier: null, tierRank: -1 },
  address: null,
  survey: { nps: null, answeredAt: null },
  engagement: { sent: 0, opened: 0, clicked: 0 },
  segments: [],
  trigger: {},
  consent: { email: 'unrecorded' },
})

describe('P0-1 portal snooze', () => {
  test('an active snooze pauses promotional sends', () => {
    const preference = {
      maxPerWeek: null,
      pausedUntil: new Date(NOW.getTime() + 30 * 86_400_000),
      snoozedUntil: new Date(NOW.getTime() + 30 * 86_400_000),
      locale: null,
    }
    expect(isSnoozed(preference, NOW)).toBe(true)
    expect(isPaused(preference, NOW)).toBe(true)
  })

  test('explain reports wouldSend false with a snooze reason', () => {
    const answer = explainDelivery({
      subject: subject(),
      audience: null,
      policy: { frequencyCap: null, quietHours: null },
      facts: {
        suppressed: false,
        preference: {
          maxPerWeek: null,
          pausedUntil: new Date(NOW.getTime() + 30 * 86_400_000),
          snoozedUntil: new Date(NOW.getTime() + 30 * 86_400_000),
          locale: null,
        },
        sentInCampaignWindow: 0,
        sentInPreferenceWindow: 0,
        timeZone: 'UTC',
      },
      now: NOW,
      logger,
    })
    expect(answer.wouldSend).toBe(false)
    expect(answer.decidedBy).toBe('pause')
    expect(answer.gates.find((gate) => gate.gate === 'pause')?.detail?.reason).toBe('snooze')
  })

  test('activating and cancelling snooze writes consent events', async () => {
    const persisted: Array<{ reason?: string | null; channel: string }> = []
    const em = {
      create: (_entity: unknown, data: { reason?: string | null; channel: string }) => data,
      persist: (row: { reason?: string | null; channel: string }) => { persisted.push(row) },
      flush: async () => undefined,
    }
    await recordSnoozeAudit(em as never, { tenantId: 't', organizationId: 'o' }, 'person', true, NOW)
    await recordSnoozeAudit(em as never, { tenantId: 't', organizationId: 'o' }, 'person', false, NOW)
    expect(persisted.map((row) => row.reason)).toEqual(['snooze_30d', 'snooze_30d', 'snooze_cancelled', 'snooze_cancelled'])
  })
})

describe('P0-2 service guard explain and preflight', () => {
  test('explain drops a promotional send while a service case is open', () => {
    const answer = explainDelivery({
      subject: subject(),
      audience: null,
      policy: { frequencyCap: null, quietHours: null, serviceGuard: true },
      facts: {
        suppressed: false,
        preference: null,
        sentInCampaignWindow: 0,
        sentInPreferenceWindow: 0,
        timeZone: 'UTC',
        serviceGuard: { active: true, label: 'RET-441', kind: 'return', openedAt: '2026-12-17T00:00:00.000Z' },
      },
      now: NOW,
      logger,
    })
    expect(answer.wouldSend).toBe(false)
    expect(answer.decidedBy).toBe('serviceGuard')
    expect(answer.gates.find((gate) => gate.gate === 'serviceGuard')?.detail?.label).toBe('RET-441')
  })

  test('audience estimate counts distinct service-guard subjects', async () => {
    const em = {
      execute: async (sql: string) => {
        if (sql.includes('to_regclass')) {
          return [{
            sales: true, catalog: true, promotions: false, cart: false, checkout: false, portal: false,
            attachments: false, shipping_carriers: false, warranty_claims: true, customer_groups: false, push_notifications: false,
          }]
        }
        if (sql.includes('sales_returns')) return [{ customer_entity_id: 'p1', status: 'open' }, { customer_entity_id: 'p2', status: 'closed' }]
        if (sql.includes('warranty_claims')) return [{ customer_id: 'p1', status: 'submitted' }, { customer_id: 'p3', status: 'draft' }]
        return []
      },
    }
    const { resetCapabilityCache } = await import('../../capabilities')
    resetCapabilityCache()
    expect(await countServiceGuardSubjects(em as never, { tenantId: 't', organizationId: 'o' })).toBe(2)
  })
})
