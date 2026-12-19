import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.resolve(__dirname, '..', '..')
const locales = ['en', 'pl', 'de', 'es', 'ko'] as const

describe('v0.5 locale parity', () => {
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
})
