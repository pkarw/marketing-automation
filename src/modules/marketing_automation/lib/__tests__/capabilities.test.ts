import { hasCatalog, hasSales, readCapabilities, resetCapabilityCache } from '../capabilities'

type Execute = (sql: string) => Promise<unknown>

function fakeEm(rows: Array<Record<string, boolean>>, spy?: { sql: string[] }) {
  return {
    execute: ((sql: string) => {
      spy?.sql.push(sql)
      return Promise.resolve(rows)
    }) as Execute,
  } as never
}

const ABSENT = {
  sales: false,
  catalog: false,
  promotions: false,
  cart: false,
  checkout: false,
  portal: false,
  attachments: false,
  shipping_carriers: false,
  warranty_claims: false,
  customer_groups: false,
  push_notifications: false,
  sales_channels: false,
  communication_channels: false,
  workflows: false,
  currencies: false,
  audit_logs: false,
  notifications: false,
  forms: false,
  wms: false,
}

beforeEach(() => resetCapabilityCache())

describe('readCapabilities', () => {
  it('reports both present when both tables resolve', async () => {
    expect(await readCapabilities(fakeEm([{ sales: true, catalog: true }]))).toEqual({ ...ABSENT, sales: true, catalog: true })
  })

  it('reports absence per module, not as all-or-nothing', async () => {
    expect(await readCapabilities(fakeEm([{ sales: false, catalog: true }]))).toEqual({ ...ABSENT, catalog: true })
  })

  it('treats anything but true as absent', async () => {
    expect(await readCapabilities(fakeEm([{} as Record<string, boolean>]))).toEqual(ABSENT)
  })

  it('treats an empty result as absent rather than throwing', async () => {
    expect(await readCapabilities(fakeEm([]))).toEqual(ABSENT)
  })

  it('asks the database, in one statement, through to_regclass', async () => {
    const spy = { sql: [] as string[] }
    await readCapabilities(fakeEm([{ sales: true, catalog: true }], spy))
    expect(spy.sql).toHaveLength(1)
    expect(spy.sql[0]).toContain('to_regclass')
    expect(spy.sql[0]).not.toContain('information_schema')
  })

  it('probes once, however many callers ask', async () => {
    const spy = { sql: [] as string[] }
    const em = fakeEm([{ sales: true, catalog: false }], spy)
    await Promise.all([readCapabilities(em), hasSales(em), hasCatalog(em), readCapabilities(em)])
    expect(spy.sql).toHaveLength(1)
  })

  it('does not cache a FAILED probe', async () => {
    let attempt = 0
    const em = {
      execute: (() => {
        attempt += 1
        return attempt === 1 ? Promise.reject(new Error('connection refused')) : Promise.resolve([{ sales: true, catalog: true }])
      }) as Execute,
    } as never
    await expect(readCapabilities(em)).rejects.toThrow('connection refused')
    expect(await readCapabilities(em)).toEqual({ ...ABSENT, sales: true, catalog: true })
  })
})
