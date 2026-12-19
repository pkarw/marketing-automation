import { assertPublicHttpUrl, isBlockedIp, SsrfError } from '../../ssrf-guard'

describe('ssrf guard', () => {
  const blocked = [
    '127.0.0.1', '127.0.0.2', '10.0.0.1', '10.255.255.255',
    '172.16.0.1', '172.31.255.255', '192.168.1.1',
    '169.254.169.254', '100.64.0.1', '100.127.255.255',
    '0.0.0.0', '224.0.0.1', '255.255.255.255',
    '::1', 'fe80::1', 'fc00::1', 'fd12:3456::1', 'ff02::1',
  ]

  it.each(blocked)('blocks %s', (address) => {
    expect(isBlockedIp(address)).toBe(true)
  })

  it('allows public addresses', () => {
    expect(isBlockedIp('8.8.8.8')).toBe(false)
    expect(isBlockedIp('1.1.1.1')).toBe(false)
    expect(isBlockedIp('172.15.0.1')).toBe(false)
    expect(isBlockedIp('172.32.0.1')).toBe(false)
    expect(isBlockedIp('100.63.0.1')).toBe(false)
    expect(isBlockedIp('100.128.0.1')).toBe(false)
    expect(isBlockedIp('2001:4860:4860::8888')).toBe(false)
  })

  it('rejects non-http schemes, credentials, localhost and private DNS answers', async () => {
    await expect(assertPublicHttpUrl('file:///etc/passwd', async () => [])).rejects.toBeInstanceOf(SsrfError)
    await expect(assertPublicHttpUrl('http://user:pass@example.com', async () => ['8.8.8.8'])).rejects.toBeInstanceOf(SsrfError)
    await expect(assertPublicHttpUrl('http://localhost/hook', async () => ['127.0.0.1'])).rejects.toBeInstanceOf(SsrfError)
    await expect(assertPublicHttpUrl('http://169.254.169.254/', async () => [])).rejects.toBeInstanceOf(SsrfError)
    await expect(assertPublicHttpUrl('https://example.com/hook', async () => ['10.1.2.3'])).rejects.toBeInstanceOf(SsrfError)
    await expect(assertPublicHttpUrl('https://example.com/hook', async () => [])).rejects.toBeInstanceOf(SsrfError)
  })

  it('accepts a public https url whose every answer is public', async () => {
    const url = await assertPublicHttpUrl('https://example.com/hook', async () => ['8.8.8.8', '1.1.1.1'])
    expect(url.hostname).toBe('example.com')
  })
})
