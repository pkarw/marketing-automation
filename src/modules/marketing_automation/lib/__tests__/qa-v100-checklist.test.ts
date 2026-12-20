import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.resolve(__dirname, '..', '..')

function read(relative: string): string {
  return fs.readFileSync(path.join(MODULE_ROOT, relative), 'utf8')
}

describe('v0.10 QA checklist', () => {
  test('sidebar stays at the existing six marketing pages', () => {
    const pages = [
      'backend/marketing/setup/page.meta.ts',
      'backend/marketing/campaigns/page.meta.ts',
      'backend/marketing/segments/page.meta.ts',
      'backend/marketing/content-blocks/page.meta.ts',
      'backend/marketing/signup-form/page.meta.ts',
      'backend/marketing/settings/page.meta.ts',
    ]
    for (const page of pages) expect(fs.existsSync(path.join(MODULE_ROOT, page))).toBe(true)
    expect(read('backend/marketing/channels/page.meta.ts')).toContain('navHidden: true')
    expect(read('backend/marketing/analytics-integrations/page.meta.ts')).toContain('navHidden: true')
    expect(read('backend/marketing/extensions/page.meta.ts')).toContain('navHidden: true')
    expect(read('backend/marketing/operations/page.meta.ts')).toContain('navHidden: true')
    expect(read('backend/marketing/readiness/page.meta.ts')).toContain('navHidden: true')
  })

  test('new views avoid native selects and raw JSON editors', () => {
    for (const file of [
      'backend/marketing/channels/page.tsx',
      'backend/marketing/analytics-integrations/page.tsx',
      'backend/marketing/extensions/page.tsx',
      'components/V100StepInspectors.tsx',
    ]) {
      const source = read(file)
      expect(source).not.toContain('<select')
      expect(source).not.toContain('type="file"')
    }
  })

  test('channels wizard uses Drawer, StepIndicator and masked credentials', () => {
    const source = read('backend/marketing/channels/page.tsx')
    expect(source).toContain('Drawer')
    expect(source).toContain('StepIndicator')
    expect(source).toContain('onStepClick')
    expect(source).toContain('keyMask')
    expect(source).toContain("t('marketing_automation.v10.back'")
    expect(source).toContain("t('marketing_automation.v10.next'")
  })
})
