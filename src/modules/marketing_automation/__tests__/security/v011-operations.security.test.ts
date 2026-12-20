import { envelopeStatus, normalizeErrorCode } from '../../lib/dead-letter'
import { sendIdempotencyKey, eventIdempotencyKey } from '../../lib/idempotency'

describe('v0.11 operations security', () => {
  test('normalizes provider errors without echoing secrets', () => {
    expect(normalizeErrorCode('401 Invalid API Key sk_live_secret')).toBe('401')
    expect(normalizeErrorCode('429 Rate Limit')).toBe('429')
  })

  test('treats erased envelopes as unavailable for replay', () => {
    expect(envelopeStatus({ encryptedReplayEnvelope: null, envelopeErasedReason: 'gdpr_erasure' })).toBe('erased')
    expect(envelopeStatus({ encryptedReplayEnvelope: 'cipher', envelopeExpiresAt: new Date(Date.now() - 1000) })).toBe('expired')
  })

  test('builds stable idempotency keys', () => {
    expect(sendIdempotencyKey('run', 'step', 'epoch')).toBe('send:run:step:epoch')
    expect(eventIdempotencyKey('sales.order.cancelled', 'tr-1')).toBe('event:sales.order.cancelled:tr-1')
  })
})
