import { formatBroadcastFrom } from '../from-address'

describe('broadcast From header', () => {
  it('pairs a display name with the default sender when no from address was set', () => {
    expect(formatBroadcastFrom({
      fromName: 'Nordic Roast',
      defaultFromEmail: 'shop@example.com',
    })).toBe('"Nordic Roast" <shop@example.com>')
  })

  it('keeps an explicit address and strips a quoted name from the default mailbox', () => {
    expect(formatBroadcastFrom({
      fromName: 'Cafe',
      fromEmail: 'hello@cafe.test',
      defaultFromEmail: '"Shop" <shop@example.com>',
    })).toBe('"Cafe" <hello@cafe.test>')
    expect(formatBroadcastFrom({
      fromName: 'Cafe',
      defaultFromEmail: '"Shop" <shop@example.com>',
    })).toBe('"Cafe" <shop@example.com>')
  })

  it('returns nothing when neither a name nor an address is available', () => {
    expect(formatBroadcastFrom({ fromName: '   ' })).toBeUndefined()
    expect(formatBroadcastFrom({ fromEmail: 'only@example.com' })).toBe('only@example.com')
  })
})
