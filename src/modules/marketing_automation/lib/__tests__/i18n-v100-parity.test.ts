import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.resolve(__dirname, '..', '..')
const locales = ['en', 'pl', 'de', 'es', 'ko'] as const

describe('v1.0.0 locale parity and genuine translations', () => {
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

  test('new v1.0.0 keys are translated rather than copied from English', () => {
    const dicts = Object.fromEntries(locales.map((locale) => [
      locale,
      JSON.parse(fs.readFileSync(path.join(MODULE_ROOT, 'i18n', `${locale}.json`), 'utf8')) as Record<string, string>,
    ]))
    const keys = Object.keys(dicts.en).filter((key) => (
      key.startsWith('marketing_automation.playbooks.')
      || key.startsWith('marketing_automation.blueprints.')
      || key.startsWith('marketing_automation.channels.whatsapp.')
      || key.startsWith('marketing_automation.channels.webPush.')
      || key.startsWith('marketing_automation.portalMessages.')
      || key.startsWith('marketing_automation.developers.')
      || key.startsWith('marketing_automation.sla.')
      || key.startsWith('marketing_automation.aimd.')
      || key.startsWith('marketing_automation.upgrade.')
      || key.startsWith('marketing_automation.webPush.')
      || key.startsWith('marketing_automation.step.send_whatsapp.')
      || key.startsWith('marketing_automation.step.send_web_push.')
    ))
    expect(keys.length).toBeGreaterThan(40)
    for (const locale of ['pl', 'de', 'es', 'ko'] as const) {
      const copies = keys.filter((key) => dicts[locale][key] === dicts.en[key])
      expect(copies).toEqual([])
    }
  })
})
