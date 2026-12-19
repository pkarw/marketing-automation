import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.resolve(__dirname, '..', '..')

function read(relative: string): string {
  return fs.readFileSync(path.join(MODULE_ROOT, relative), 'utf8')
}

describe('v0.7 QA checklist', () => {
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
    expect(read('backend/marketing/experiments/page.meta.ts')).toContain('navHidden: true')
    expect(read('backend/marketing/analytics/predictive/page.meta.ts')).toContain('navHidden: true')
    expect(read('backend/marketing/approvals/page.meta.ts')).toContain('navHidden: true')
  })

  test('new views wrap tooltips and avoid native selects', () => {
    for (const file of [
      'backend/marketing/experiments/page.tsx',
      'backend/marketing/analytics/predictive/page.tsx',
      'backend/marketing/approvals/page.tsx',
      'backend/marketing/approvals/[id]/page.tsx',
    ]) {
      const source = read(file)
      expect(source).toContain('TooltipProvider')
      expect(source).not.toContain('<select')
      expect(source).not.toContain('type="file"')
    }
  })

  test('ACL declares approve, analytics and holdout grants', () => {
    const acl = read('acl.ts')
    expect(acl).toContain('marketing_automation.campaigns.approve')
    expect(acl).toContain('marketing_automation.analytics.view')
    expect(acl).toContain('marketing_automation.holdout.manage')
  })

  test('AI tools stay draft or read-only', () => {
    const source = read('ai-tools/enterprise-pack.ts')
    expect(source).toContain('marketing_automation.submit_for_review')
    expect(source).not.toContain('campaigns.approve')
    expect(source).not.toContain('forms.publish')
  })
})
