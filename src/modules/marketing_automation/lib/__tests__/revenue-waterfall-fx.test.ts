import {
  lookupHistoricalRate,
  needsHistoricalFxLookup,
} from '../revenue-waterfall'
import { resolveHistoricalFx } from '../engine/net-revenue'

describe('revenue waterfall FX lookups', () => {
  test('skips historical lookups for base currency or a valid order rate', () => {
    expect(needsHistoricalFxLookup('PLN', 'PLN', null)).toBe(false)
    expect(needsHistoricalFxLookup('EUR', 'PLN', '4.28')).toBe(false)
    expect(needsHistoricalFxLookup('EUR', 'PLN', 4.28)).toBe(false)
    expect(needsHistoricalFxLookup('EUR', 'PLN', null)).toBe(true)
    expect(needsHistoricalFxLookup('EUR', 'PLN', '0')).toBe(true)
  })

  test('memoizes historical lookups by currency and calendar day', async () => {
    const lookup = jest.fn(async () => 4.21)
    const cache = new Map<string, Promise<number | null>>()
    const first = await lookupHistoricalRate(lookup, cache, 'EUR', '2026-12-18T10:20:00.000Z')
    const second = await lookupHistoricalRate(lookup, cache, 'EUR', '2026-12-18T22:01:00.000Z')
    const otherDay = await lookupHistoricalRate(lookup, cache, 'EUR', '2026-12-19T01:00:00.000Z')
    expect(first).toBe(4.21)
    expect(second).toBe(4.21)
    expect(otherDay).toBe(4.21)
    expect(lookup).toHaveBeenCalledTimes(2)
    expect(lookup).toHaveBeenNthCalledWith(1, 'EUR', '2026-12-18')
    expect(lookup).toHaveBeenNthCalledWith(2, 'EUR', '2026-12-19')
  })

  test('falls back when a historical lookup times out or rejects', async () => {
    const cache = new Map<string, Promise<number | null>>()
    const timedOut = await lookupHistoricalRate(
      () => new Promise(() => undefined),
      cache,
      'EUR',
      '2026-12-18T10:20:00.000Z',
      20,
    )
    const rejected = await lookupHistoricalRate(
      async () => { throw new Error('provider down') },
      new Map(),
      'USD',
      '2026-12-18T10:20:00.000Z',
      50,
    )
    expect(timedOut).toBeNull()
    expect(rejected).toBeNull()
    expect(resolveHistoricalFx({ historicalRate: timedOut, estimatedRate: 1 })).toEqual({
      rate: 1,
      source: 'estimated',
      fxEstimated: true,
    })
  })
})
