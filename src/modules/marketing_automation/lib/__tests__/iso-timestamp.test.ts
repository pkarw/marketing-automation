import { toIso } from '../iso-timestamp'

describe('toIso', () => {
  test('formats a Date', () => {
    expect(toIso(new Date('2026-09-28T12:00:00.000Z'))).toBe('2026-09-28T12:00:00.000Z')
  })

  test('formats the string node-pg returns from em.execute', () => {
    // Both shapes show up: an ISO string, and Postgres timestamptz text with a space.
    expect(toIso('2026-09-28T12:00:00.000Z')).toBe('2026-09-28T12:00:00.000Z')
    expect(toIso('2026-09-28 12:00:00+00')).toBe('2026-09-28T12:00:00.000Z')
  })

  test('is null for an absent value rather than throwing', () => {
    expect(toIso(null)).toBeNull()
    expect(toIso(undefined)).toBeNull()
    expect(toIso('')).toBeNull()
    expect(toIso('not a date')).toBeNull()
  })
})
