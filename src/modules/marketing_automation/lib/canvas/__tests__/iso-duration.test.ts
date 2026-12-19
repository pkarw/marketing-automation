import {
  formatIsoDuration,
  formatIsoDurationDays,
  formatIsoDurationHours,
  formatIsoDurationMinutes,
  parseDurationMinutes,
} from '../iso-duration'

describe('ISO-8601 DurationInput values', () => {
  test('formats coupon expiry hours, portal TTL days, and staff throttle minutes', () => {
    const expiresInHours = 48
    const ttlDays = 7
    const throttleMinutes = 240

    expect(formatIsoDurationHours(expiresInHours)).toBe('PT48H')
    expect(formatIsoDurationDays(ttlDays)).toBe('P7D')
    expect(formatIsoDuration(throttleMinutes)).toBe('PT4H')
    expect(formatIsoDuration(90)).toBe('PT90M')
    expect(formatIsoDuration(1440)).toBe('P1D')
    expect(formatIsoDurationMinutes(30)).toBe('PT30M')
  })

  test('parses ISO-8601 and shorthand durations back to minutes', () => {
    expect(parseDurationMinutes('PT48H')).toBe(48 * 60)
    expect(parseDurationMinutes('P7D')).toBe(7 * 24 * 60)
    expect(parseDurationMinutes('PT4H')).toBe(240)
    expect(parseDurationMinutes('PT90M')).toBe(90)
    expect(parseDurationMinutes('PT30M')).toBe(30)
    expect(parseDurationMinutes('P1DT2H')).toBe(26 * 60)
    expect(parseDurationMinutes('48h')).toBe(48 * 60)
    expect(parseDurationMinutes('7d')).toBe(7 * 24 * 60)
    expect(parseDurationMinutes('4h')).toBe(240)
    expect(parseDurationMinutes('30m')).toBe(30)
  })
})
