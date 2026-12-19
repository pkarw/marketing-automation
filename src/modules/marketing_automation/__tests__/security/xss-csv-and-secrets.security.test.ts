import fs from 'node:fs'
import path from 'node:path'
import { csvCell } from '../../lib/csv-cell'
import { renderPublicQuizHtml } from '../../lib/quizzes'
import { timingSafeEqualText } from '../../lib/timing-safe'
import { verifyHmacSha256 } from '../../lib/esp/verify'

const MODULE_ROOT = path.resolve(__dirname, '../..')

describe('SEC-04 quiz embed XSS', () => {
  it('does not interpolate product fields through innerHTML', () => {
    const html = renderPublicQuizHtml({
      slug: 'fit',
      title: 'Fit quiz',
      questions: [],
      captureMode: 'optional',
      orgSlug: 'acme',
    })
    expect(html).not.toContain('results.innerHTML')
    expect(html).toContain('textContent')
    expect(html).toContain('createElement')
    const payload = '<img src=x onerror=alert(1)>'
    expect(html).not.toContain(payload)
  })
})

describe('SEC-07 CSV formula injection', () => {
  it.each(['=CMD|calc', '+1', '-1', '@SUM(A1)', '\tTAB', '\rCR'])('neutralizes %j', (value) => {
    const cell = csvCell(value)
    expect(cell.startsWith('"\'')).toBe(true)
    expect(cell).toContain(value.replace(/"/g, '""'))
  })

  it('privacy-compliance export uses the shared csvCell helper', () => {
    const source = fs.readFileSync(path.join(MODULE_ROOT, 'backend/marketing/privacy-compliance/page.tsx'), 'utf8')
    expect(source).toContain("from '../../../lib/csv-cell'")
    expect(source).toContain('csvCell(')
  })
})

describe('SEC-06 timing-safe comparisons', () => {
  it('rejects mismatched secrets without throwing on length differences', () => {
    expect(timingSafeEqualText('short', 'much-longer-secret')).toBe(false)
    expect(timingSafeEqualText('same-secret', 'same-secret')).toBe(true)
  })

  it('ESP HMAC verification uses the constant-length safe wrapper', () => {
    const body = '{"ok":true}'
    const secret = 'provider-secret'
    const { createHmac } = require('node:crypto') as typeof import('node:crypto')
    const signature = createHmac('sha256', secret).update(body).digest('hex')
    expect(verifyHmacSha256(secret, body, signature)).toBe(true)
    expect(verifyHmacSha256(secret, body, '00')).toBe(false)
    expect(verifyHmacSha256(secret, body, null)).toBe(false)
  })

  it('inbound accepts a header token and tracking tokens stay on the signed t parameter', () => {
    const inbound = fs.readFileSync(path.join(MODULE_ROOT, 'api/inbound/route.ts'), 'utf8')
    expect(inbound).toContain('x-inbound-token')
    expect(inbound).toContain('authorization')
    const connectorsInbound = fs.readFileSync(path.join(MODULE_ROOT, 'api/connectors/inbound/route.ts'), 'utf8')
    expect(connectorsInbound).toContain('x-inbound-token')
    expect(connectorsInbound).toContain('authorization')
    const ecosystem = fs.readFileSync(path.join(MODULE_ROOT, 'lib/integrations/ecosystem.ts'), 'utf8')
    expect(ecosystem).toContain('timingSafeEqualText')
    expect(ecosystem).toContain('assertPublicHttpUrl')
  })
})
