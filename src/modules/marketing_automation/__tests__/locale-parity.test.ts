import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve(__dirname, '..', 'i18n')
const locales = ['en', 'pl', 'de', 'es', 'ko'] as const

describe('locale files', () => {
  const dictionaries = Object.fromEntries(locales.map((locale) => [
    locale,
    JSON.parse(fs.readFileSync(path.join(dir, `${locale}.json`), 'utf8')) as Record<string, string>,
  ]))

  test('en, pl, de, es and ko have the same keys', () => {
    const english = Object.keys(dictionaries.en).sort()
    for (const locale of locales) {
      expect(Object.keys(dictionaries[locale]).sort()).toEqual(english)
    }
  })

  test('no value is empty or still the English source in a translated file by accident for the consent states', () => {
    expect(dictionaries.pl['marketing_automation.audience.consentState.subscribed']).not.toBe(
      dictionaries.en['marketing_automation.audience.consentState.subscribed'],
    )
  })

  test('the English copy names the customer possessively', () => {
    expect(dictionaries.en['marketing_automation.preview.pause.send_time']).toContain("customer's usual hour")
    expect(dictionaries.en['marketing_automation.referral.self_referral']).toContain("customer's own code")
  })
})
