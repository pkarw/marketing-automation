import { formatDuration, largestDividingUnit, minutesFromUnit } from '../duration'

describe('formatDuration', () => {
  test('picks a human unit instead of raw minutes', () => {
    expect(formatDuration(45, 'en')).toBe('45 min')
    expect(formatDuration(360, 'en')).toBe('6 hours')
    expect(formatDuration(2880, 'en')).toBe('2 days')
    expect(formatDuration(10080, 'en')).toBe('1 week')
    expect(formatDuration(3240, 'en')).toBe('2 days 6 hours')
  })

  test('uses the locale plural category when a translator is given', () => {
    const seen: string[] = []
    const text = formatDuration(2880, 'pl', (key, fallback) => {
      seen.push(key)
      return key.endsWith('.few') || key.endsWith('.other') ? 'dni' : fallback
    })
    expect(text).toBe('2 dni')
    expect(seen.some((key) => key.startsWith('marketing_automation.duration.days'))).toBe(true)
  })
})

describe('largestDividingUnit', () => {
  test('selects the largest unit that divides the stored minutes', () => {
    expect(largestDividingUnit(45)).toEqual({ unit: 'minutes', value: 45 })
    expect(largestDividingUnit(360)).toEqual({ unit: 'hours', value: 6 })
    expect(largestDividingUnit(2880)).toEqual({ unit: 'days', value: 2 })
    expect(largestDividingUnit(10080)).toEqual({ unit: 'weeks', value: 1 })
    expect(minutesFromUnit(2, 'days')).toBe(2880)
  })
})
