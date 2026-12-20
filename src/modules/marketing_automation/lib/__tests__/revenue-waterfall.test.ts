jest.mock('../capabilities', () => ({
  hasSales: jest.fn(async () => true),
}))

jest.mock('../analytics/revenue', () => ({
  resolveBaseCurrencyCode: jest.fn(async () => 'PLN'),
}))

import {
  loadRevenueWaterfall,
  needsHistoricalFxLookup,
  pickLocalHistoricalRate,
} from '../revenue-waterfall'

const scope = { tenantId: 'tenant-1', organizationId: 'org-1' }

function order(id: string, placedAt: string, currency = 'EUR', exchangeRate: string | null = null) {
  return {
    id,
    status: 'paid',
    currency_code: currency,
    exchange_rate: exchangeRate,
    grand_total_gross_amount: '100',
    grand_total_net_amount: '100',
    refunded_total_amount: '0',
    placed_at: placedAt,
  }
}

function dayStamp(offset: number): string {
  const date = new Date(Date.UTC(2026, 0, 1 + offset))
  return date.toISOString()
}

describe('revenue waterfall FX lookups', () => {
  test('skips historical lookups for base currency or a valid order rate', () => {
    expect(needsHistoricalFxLookup('PLN', 'PLN', null)).toBe(false)
    expect(needsHistoricalFxLookup('EUR', 'PLN', '4.28')).toBe(false)
    expect(needsHistoricalFxLookup('EUR', 'PLN', null)).toBe(true)
  })

  test('picks the nearest local rate on or before the order date', () => {
    const rates = [
      { fromCurrency: 'EUR', toCurrency: 'PLN', rate: 4.4, date: new Date('2026-12-20T00:00:00.000Z') },
      { fromCurrency: 'EUR', toCurrency: 'PLN', rate: 4.2, date: new Date('2026-12-18T00:00:00.000Z') },
      { fromCurrency: 'EUR', toCurrency: 'PLN', rate: 4.1, date: new Date('2026-12-10T00:00:00.000Z') },
    ]
    expect(pickLocalHistoricalRate(rates, 'EUR', 'PLN', '2026-12-18T15:00:00.000Z')).toBe(4.2)
    expect(pickLocalHistoricalRate(rates, 'EUR', 'PLN', '2026-12-01T00:00:00.000Z')).toBe(4.4)
    expect(pickLocalHistoricalRate([], 'EUR', 'PLN', '2026-12-18T00:00:00.000Z')).toBeNull()
  })

  test('never calls exchangeRateService.getRate and uses one local exchange_rates query', async () => {
    const getRate = jest.fn()
    const execute = jest.fn(async (sql: string) => {
      if (sql.includes('sales_orders')) {
        return [
          order('o1', '2026-12-18T10:00:00.000Z'),
          order('o2', '2026-12-19T10:00:00.000Z'),
        ]
      }
      if (sql.includes('exchange_rates')) {
        return [
          { from_currency_code: 'EUR', to_currency_code: 'PLN', rate: '4.30', date: '2026-12-19T00:00:00.000Z' },
          { from_currency_code: 'EUR', to_currency_code: 'PLN', rate: '4.20', date: '2026-12-18T00:00:00.000Z' },
        ]
      }
      return []
    })
    const report = await loadRevenueWaterfall(
      { getConnection: () => ({ execute }) } as never,
      { resolve: () => ({ getRate }) },
      scope,
    )
    expect(getRate).not.toHaveBeenCalled()
    expect(execute.mock.calls.filter(([sql]) => String(sql).includes('exchange_rates'))).toHaveLength(1)
    expect(report.orders.find((row) => row.id === 'o1')?.fxSource).toBe('historical')
    expect(report.orders.find((row) => row.id === 'o1')?.converted).toBe(420)
    expect(report.orders.find((row) => row.id === 'o2')?.converted).toBe(430)
  })

  test('falls back to an estimated rate when exchange_rates is missing', async () => {
    const getRate = jest.fn()
    const execute = jest.fn(async (sql: string) => {
      if (sql.includes('sales_orders')) return [order('o1', '2026-12-18T10:00:00.000Z')]
      if (sql.includes('exchange_rates')) throw new Error('relation "exchange_rates" does not exist')
      return []
    })
    const report = await loadRevenueWaterfall(
      { getConnection: () => ({ execute }) } as never,
      { resolve: () => ({ getRate }) },
      scope,
    )
    expect(getRate).not.toHaveBeenCalled()
    expect(report.orders[0]?.fxEstimated).toBe(true)
    expect(report.orders[0]?.converted).toBe(100)
  })

  test('prices 250 orders across 150 days in under 50ms', async () => {
    const orders = Array.from({ length: 250 }, (_, index) => order(`o${index}`, dayStamp(index % 150)))
    const rates = Array.from({ length: 150 }, (_, index) => ({
      from_currency_code: 'EUR',
      to_currency_code: 'PLN',
      rate: '4.25',
      date: dayStamp(index),
    }))
    const execute = jest.fn(async (sql: string) => {
      if (sql.includes('sales_orders')) return orders
      if (sql.includes('exchange_rates')) return rates
      return []
    })
    const started = Date.now()
    const report = await loadRevenueWaterfall(
      { getConnection: () => ({ execute }) } as never,
      { resolve: () => ({ getRate: jest.fn() }) },
      scope,
    )
    expect(Date.now() - started).toBeLessThan(50)
    expect(report.orders).toHaveLength(250)
    expect(report.fxEstimatedCount).toBe(0)
  })
})
