import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.resolve(__dirname, '..', '..')
const locales = ['en', 'pl', 'de', 'es', 'ko'] as const

describe('v0.12 locale parity and genuine translations', () => {
  test('every locale has the same keys', () => {
    const dicts = Object.fromEntries(locales.map((locale) => [
      locale,
      JSON.parse(fs.readFileSync(path.join(MODULE_ROOT, 'i18n', `${locale}.json`), 'utf8')) as Record<string, string>,
    ]))
    const english = Object.keys(dicts.en).sort()
    for (const locale of locales) {
      expect(Object.keys(dicts[locale]).sort()).toEqual(english)
    }
  })

  test('new v0.12 keys are translated rather than copied from English', () => {
    const dicts = Object.fromEntries(locales.map((locale) => [
      locale,
      JSON.parse(fs.readFileSync(path.join(MODULE_ROOT, 'i18n', `${locale}.json`), 'utf8')) as Record<string, string>,
    ]))
    const keys = Object.keys(dicts.en).filter((key) => (
      key.startsWith('marketing_automation.migrations.')
      || key.startsWith('marketing_automation.journeys.versioning.')
      || key.startsWith('marketing_automation.journeys.shadow.')
      || key.startsWith('marketing_automation.journeys.personas.')
      || key.startsWith('marketing_automation.journeys.canary.')
      || key.startsWith('marketing_automation.deliverability.pools.')
      || key.startsWith('marketing_automation.deliverability.bimi.')
      || key.startsWith('marketing_automation.deliverability.circuitBreaker.')
      || key.startsWith('marketing_automation.compliance.')
    ))
    expect(keys.length).toBeGreaterThan(40)
    for (const locale of ['pl', 'de', 'es', 'ko'] as const) {
      const copies = keys.filter((key) => dicts[locale][key] === dicts.en[key])
      expect(copies).toEqual([])
    }
  })
})
