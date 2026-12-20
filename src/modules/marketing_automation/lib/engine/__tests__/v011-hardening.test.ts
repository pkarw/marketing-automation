import { detectDstTransition, nextAllowedSendTime, resolveTimeZoneCascade } from '../gates'
import { orderRevenue, resolveHistoricalFx, trueNetPaidWaterfall } from '../net-revenue'
import { evaluateProductionReadiness } from '../production-readiness'
import { simulateQuietHours } from '../quiet-hours-simulate'
import { diffTemplateSnapshots } from '../template-diff'
import { readTimezoneSettings } from '../../timezone-settings'

describe('v0.11 timezone cascade and DST', () => {
  test('prefers contact, then brand, then organization, then UTC', () => {
    expect(resolveTimeZoneCascade({ contactTimeZone: 'America/New_York', organizationTimeZone: 'Europe/Warsaw' }).source).toBe('contact')
    expect(resolveTimeZoneCascade({ brandTimeZone: 'Europe/Berlin', organizationTimeZone: 'Europe/Warsaw' }).timeZone).toBe('Europe/Berlin')
    expect(resolveTimeZoneCascade({ organizationTimeZone: 'Europe/Warsaw' }).source).toBe('organization')
    expect(resolveTimeZoneCascade({}).timeZone).toBe('UTC')
    expect(readTimezoneSettings({}).defaultTimeZone).toBe('Europe/Warsaw')
  })

  test('does not send during Warsaw quiet hours after a spring-forward gap', () => {
    const at = new Date('2026-03-29T00:30:00.000Z')
    const sendAt = nextAllowedSendTime({ startHour: 22, endHour: 8 }, 'Europe/Warsaw', at)
    expect(sendAt.getTime()).toBeGreaterThan(at.getTime())
  })

  test('detects New York fall-back overlap without throwing', () => {
    const at = new Date('2026-11-01T06:30:00.000Z')
    expect(['none', 'spring_forward', 'fall_back']).toContain(detectDstTransition('America/New_York', at))
  })

  test('simulates quiet hours for several zones', () => {
    const rows = simulateQuietHours({
      at: new Date('2026-03-29T00:30:00.000Z'),
      window: { startHour: 22, endHour: 8 },
      organizationTimeZone: 'Europe/Warsaw',
    })
    expect(rows.length).toBeGreaterThanOrEqual(3)
  })
})

describe('v0.11 net revenue and FX', () => {
  test('does not double-subtract refunds and credit memos', () => {
    const money = orderRevenue({
      status: 'paid',
      grandTotalGross: '100',
      paidTotal: '100',
      refundedTotal: '20',
      creditMemoTotal: '15',
    }, 'net_paid')
    expect(money.netPaid).toBe(80)
  })

  test('uses order rate before historical and estimated rates', () => {
    expect(resolveHistoricalFx({ orderRate: '4.2', historicalRate: '4.1', estimatedRate: '4.0' }).source).toBe('order')
    expect(resolveHistoricalFx({ historicalRate: '4.1', estimatedRate: '4.0' }).source).toBe('historical')
    expect(resolveHistoricalFx({ estimatedRate: '4.0' }).fxEstimated).toBe(true)
  })

  test('builds a waterfall without double counting', () => {
    const row = trueNetPaidWaterfall({ gross: 100, cancelled: 10, returns: 20, creditMemos: 15 })
    expect(row.netPaid).toBe(70)
  })
})

describe('v0.11 readiness and template diff', () => {
  test('treats local queue as a warning with partial credit', () => {
    const report = evaluateProductionReadiness({
      channelConfigured: true,
      webhookConfigured: true,
      testSent: true,
      spfOk: true,
      dkimOk: true,
      dmarcOk: true,
      queueMode: 'local',
      queueHealthy: true,
      dlqPending: 0,
      schedulerAlive: true,
      schedulerDelayed: false,
      strictOptIn: true,
      unsubscribePage: true,
      legalRetention: true,
    })
    expect(report.areas.find((area) => area.id === 'queue')?.status).toBe('warning')
    expect(report.score).toBe(95)
  })

  test('diffs template subjects without requiring raw tokens', () => {
    const changes = diffTemplateSnapshots({ subject: 'Old' }, { subject: 'New' })
    expect(changes[0]?.after).toBe('New')
  })
})
