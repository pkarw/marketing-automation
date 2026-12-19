import { readBoundedJson, PUBLIC_JSON_BODY_BYTES } from '../../lib/bounded-json'
import { loyaltySourceHasOrgScope } from './helpers'

function streamOf(text: string): ReadableStream<Uint8Array> {
  const bytes = new TextEncoder().encode(text)
  return new ReadableStream({
    start(controller) {
      controller.enqueue(bytes)
      controller.close()
    },
  })
}

describe('SEC-08 oversized public bodies', () => {
  it('rejects a JSON body larger than the 64 KiB cap while reading', async () => {
    const oversized = `{"pad":"${'x'.repeat(PUBLIC_JSON_BODY_BYTES)}"}`
    const result = await readBoundedJson({
      headers: { get: (name) => name === 'content-length' ? String(oversized.length) : null },
      body: streamOf(oversized),
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.response.status).toBe(413)
  })

  it('accepts a small JSON body', async () => {
    const result = await readBoundedJson({
      headers: { get: () => null },
      body: streamOf('{"rewardId":"11111111-1111-4111-8111-111111111111"}'),
    })
    expect(result.ok).toBe(true)
  })
})

describe('SEC-05 cross-org loyalty scope', () => {
  it('customer group sync filters by organizationId as well as tenantId', () => {
    expect(loyaltySourceHasOrgScope()).toBe(true)
  })
})
