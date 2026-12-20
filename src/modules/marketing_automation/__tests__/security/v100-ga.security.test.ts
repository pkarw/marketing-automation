import fs from 'node:fs'
import path from 'node:path'
import { collectPiiLeaks } from '../../lib/engine/blueprint'
import { signWebhookPayload } from '../../lib/developers'
import { timingSafeEqualText } from '../../lib/timing-safe'

const MODULE_ROOT = path.resolve(__dirname, '../..')

describe('v1.0.0 GA security', () => {
  test('blueprint leak detector flags emails and secrets', () => {
    expect(collectPiiLeaks({ email: 'a@b.c' }).length).toBeGreaterThan(0)
    expect(collectPiiLeaks({ api_key: 'secret' }).length).toBeGreaterThan(0)
  })

  test('webhook HMAC compare is constant-length safe', () => {
    const signature = signWebhookPayload('secret-value', '1', '{"ok":true}')
    expect(timingSafeEqualText(signature, signature)).toBe(true)
    expect(timingSafeEqualText(signature, 'short')).toBe(false)
  })

  test('GET GA routes do not call external HTTP', () => {
    for (const file of [
      'api/playbooks/route.ts',
      'api/sla/route.ts',
      'api/channels/whatsapp/route.ts',
      'api/channels/web-push/route.ts',
      'api/developers/openapi/route.ts',
    ]) {
      const source = fs.readFileSync(path.join(MODULE_ROOT, file), 'utf8')
      expect(source).not.toMatch(/fetchPublicHttp|fetch\(/)
    }
  })

  test('WhatsApp and webhook playground outbound calls use the SSRF-safe helper', () => {
    const omnichannel = fs.readFileSync(path.join(MODULE_ROOT, 'lib/omnichannel.ts'), 'utf8')
    const developers = fs.readFileSync(path.join(MODULE_ROOT, 'lib/developers.ts'), 'utf8')
    expect(omnichannel).toContain('fetchPublicHttp')
    expect(developers).toContain('fetchPublicHttp')
    expect(developers).toContain('timingSafeEqualText')
  })
})
