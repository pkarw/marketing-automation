import { generateKeyPairSync, createSign, X509Certificate } from 'node:crypto'
import { resolveWebhookSecret } from '../../lib/webhook-secrets'
import { assertPublicHttpUrl, SsrfError } from '../../lib/ssrf-guard'
import { fetchPublicHttp } from '../../lib/safe-fetch'
import { assertSnsServiceUrl, snsStringToSign, verifySnsMessage, SnsVerifyError } from '../../lib/sns-verify'
import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.resolve(__dirname, '../..')

describe('SEC-01 webhook secret resolution', () => {
  const original = { ...process.env }

  afterEach(() => {
    process.env = { ...original }
  })

  it('never reads DATABASE_URL, JWT_SECRET or TENANT_DATA_ENCRYPTION_KEY from a caller-supplied name', () => {
    process.env.DATABASE_URL = 'postgres://secret-db'
    process.env.JWT_SECRET = 'jwt-secret-value'
    process.env.TENANT_DATA_ENCRYPTION_KEY = 'tenant-key'
    process.env.OM_MARKETING_WEBHOOK_SECRET_HOOK = 'allowed-secret'
    expect(resolveWebhookSecret('DATABASE_URL')).toBe('')
    expect(resolveWebhookSecret('JWT_SECRET')).toBe('')
    expect(resolveWebhookSecret('TENANT_DATA_ENCRYPTION_KEY')).toBe('')
    expect(resolveWebhookSecret('HOOK')).toBe('allowed-secret')
  })

  it('rejects names that are not the allowlisted identifier shape', () => {
    expect(resolveWebhookSecret('../JWT_SECRET')).toBe('')
    expect(resolveWebhookSecret('hook')).toBe('')
  })

  it('source no longer indexes process.env by a caller-supplied secret name', () => {
    for (const file of [
      'api/webhooks/test/route.ts',
      'steps/http-webhook.ts',
    ]) {
      const source = fs.readFileSync(path.join(MODULE_ROOT, file), 'utf8')
      expect(source).not.toMatch(/process\.env\[auth\.secretName\]/)
      expect(source).not.toMatch(/process\.env\[params\.authSecretName\]/)
      expect(source).not.toMatch(/process\.env\[.*secretName/)
    }
  })
})

describe('SEC-03 SSRF guards', () => {
  it.each([
    'http://127.0.0.1/hook',
    'http://localhost/hook',
    'http://169.254.169.254/latest/meta-data',
    'http://10.0.0.8/hook',
    'http://192.168.1.9/hook',
    'http://[::1]/hook',
  ])('blocks %s', async (url) => {
    await expect(assertPublicHttpUrl(url, async () => ['127.0.0.1'])).rejects.toBeInstanceOf(SsrfError)
  })

  it('rejects http when https is required', async () => {
    await expect(assertPublicHttpUrl('http://example.com/hook', async () => ['8.8.8.8'], { httpsOnly: true }))
      .rejects.toBeInstanceOf(SsrfError)
  })

  it('does not follow redirects', async () => {
    const original = global.fetch
    global.fetch = (async () => new Response(null, { status: 302, headers: { location: 'http://127.0.0.1/' } })) as typeof fetch
    try {
      await expect(fetchPublicHttp('https://example.com/hook', { resolve: async () => ['8.8.8.8'] }))
        .rejects.toBeInstanceOf(SsrfError)
    } finally {
      global.fetch = original
    }
  })
})

describe('SEC-02 SNS URL pinning and signature verification', () => {
  it('rejects the substring bypass host', () => {
    expect(() => assertSnsServiceUrl('https://sns.evil.com/.amazonaws.com/cert.pem', 'SigningCertURL'))
      .toThrow(SnsVerifyError)
    expect(() => assertSnsServiceUrl('https://sns.us-east-1.amazonaws.com.evil.com/cert.pem', 'SigningCertURL'))
      .toThrow(SnsVerifyError)
  })

  it('rejects userinfo, non-https, port override and non-pem cert paths', () => {
    expect(() => assertSnsServiceUrl('https://user:pass@sns.us-east-1.amazonaws.com/cert.pem', 'SigningCertURL')).toThrow()
    expect(() => assertSnsServiceUrl('http://sns.us-east-1.amazonaws.com/cert.pem', 'SigningCertURL')).toThrow()
    expect(() => assertSnsServiceUrl('https://sns.us-east-1.amazonaws.com:8443/cert.pem', 'SigningCertURL')).toThrow()
    expect(() => assertSnsServiceUrl('https://sns.us-east-1.amazonaws.com/cert.txt', 'SigningCertURL')).toThrow()
  })

  it('accepts a pinned SNS https cert url', () => {
    const url = assertSnsServiceUrl('https://sns.us-east-1.amazonaws.com/SimpleNotificationService-abc.pem', 'SigningCertURL')
    expect(url.hostname).toBe('sns.us-east-1.amazonaws.com')
  })

  it('rejects an unsigned SES payload', async () => {
    await expect(verifySnsMessage({ Type: 'Notification', Message: '{}' }, {
      resolve: async () => ['8.8.8.8'],
      fetchCert: async () => 'not-a-cert',
    })).rejects.toBeInstanceOf(SnsVerifyError)
  })

  it('verifies a correctly signed notification and rejects a forged one', async () => {
    const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
    const certPem = publicKey.export({ type: 'spki', format: 'pem' }).toString()
    // verifySnsMessage expects an X.509 cert; wrap the SPKI by signing with a self-signed flow via X509Certificate is hard,
    // so feed a generated cert if openssl is unavailable by stubbing fetchCert with a real self-signed cert.
    const { execSync } = await import('node:child_process')
    const tmp = fs.mkdtempSync('/tmp/sns-')
    fs.writeFileSync(path.join(tmp, 'key.pem'), privateKey.export({ type: 'pkcs8', format: 'pem' }))
    execSync(`openssl req -new -x509 -key ${tmp}/key.pem -out ${tmp}/cert.pem -days 1 -subj /CN=sns.us-east-1.amazonaws.com`, { stdio: 'ignore' })
    const pem = fs.readFileSync(path.join(tmp, 'cert.pem'), 'utf8')
    expect(new X509Certificate(pem).publicKey).toBeTruthy()

    const body: Record<string, unknown> = {
      Type: 'Notification',
      Message: '{"ok":true}',
      MessageId: 'mid-1',
      Timestamp: '2026-12-19T00:00:00.000Z',
      TopicArn: 'arn:aws:sns:us-east-1:123:ses',
      SignatureVersion: '2',
      SigningCertURL: 'https://sns.us-east-1.amazonaws.com/cert.pem',
    }
    const signer = createSign('RSA-SHA256')
    signer.update(snsStringToSign(body), 'utf8')
    signer.end()
    body.Signature = signer.sign(privateKey, 'base64')

    await expect(verifySnsMessage(body, {
      resolve: async () => ['8.8.8.8'],
      fetchCert: async () => pem,
    })).resolves.toBeUndefined()

    await expect(verifySnsMessage({ ...body, Signature: Buffer.from('forged').toString('base64') }, {
      resolve: async () => ['8.8.8.8'],
      fetchCert: async () => pem,
    })).rejects.toBeInstanceOf(SnsVerifyError)

    void certPem
  })
})
