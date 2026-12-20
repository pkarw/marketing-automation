import { maskEmail, transactionalAutoPauseForbidden } from '../../lib/engine/sender-pools'
import { fetchPublicHttp } from '../../lib/safe-fetch'
import fs from 'node:fs'
import path from 'node:path'

describe('v0.12 RC security', () => {
  test('masks PII and forbids transactional auto-pause', () => {
    expect(maskEmail('alex@example.com')).toBe('a***@example.com')
    expect(transactionalAutoPauseForbidden('transactional', 'pause')).toBe(true)
    expect(transactionalAutoPauseForbidden('marketing', 'pause')).toBe(false)
  })

  test('outbound migration fetches stay on the SSRF-safe helper', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../lib/migration-studio.ts'), 'utf8')
    expect(source).toContain('fetchPublicHttp')
    expect(source).not.toMatch(/fetch\(/)
    expect(typeof fetchPublicHttp).toBe('function')
  })

  test('GET readiness and sender-pool routes do not call external HTTP', () => {
    const readiness = fs.readFileSync(path.join(__dirname, '../../api/compliance/readiness/route.ts'), 'utf8')
    const pools = fs.readFileSync(path.join(__dirname, '../../api/deliverability/sender-pools/route.ts'), 'utf8')
    expect(readiness).not.toMatch(/fetchPublicHttp|fetch\(/)
    expect(pools).not.toMatch(/fetchPublicHttp|fetch\(/)
  })
})
