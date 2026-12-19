import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.resolve(__dirname, '..', '..')

function read(relative: string): string {
  return fs.readFileSync(path.join(MODULE_ROOT, relative), 'utf8')
}

describe('v0.6 QA checklist', () => {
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
  })

  test('issue promotion inspector uses a searchable promotion list', () => {
    const source = read('components/V060StepInspectors.tsx')
    expect(source).toContain('/api/marketing_automation/promotions')
    expect(source).toContain('dedupe')
    expect(source).toContain('previewCouponCode')
  })

  test('email studio has coupon, cart, visibility and media picker', () => {
    expect(read('components/email/EmailBlockPalette.tsx')).toContain('coupon_code')
    expect(read('components/email/EmailBlockPalette.tsx')).toContain('cart_summary')
    expect(read('components/email/VisibilityPanel.tsx')).toContain('customer_groups')
    expect(read('components/email/MediaPickerDialog.tsx')).toContain('/api/attachments/library')
    expect(read('components/email/EmailStudio.tsx')).toContain('previewAs')
  })

  test('portal widgets register official spots and preference snooze', () => {
    const table = read('widgets/injection-table.ts')
    expect(table).toContain('portal:home:before')
    expect(table).toContain('portal:dashboard:before')
    expect(table).toContain('portal:profile:after')
    expect(read('widgets/injection/portal-preferences/widget.client.tsx')).toContain('snoozeDays: 30')
  })

  test('service guard and staff push stay staff-only', () => {
    expect(read('backend/marketing/settings/page.tsx')).toContain('serviceGuard')
    expect(read('steps/notify-staff-push.ts')).toContain('sendCustomPush')
    expect(read('steps/notify-staff-push.ts')).toContain('USER_DEVICES')
    expect(read('components/V060StepInspectors.tsx')).toContain('staffOnly')
  })

  test('templates cover all six v0.6 journeys', () => {
    const source = read('lib/templates.ts')
    for (const id of ['abandoned_cart', 'failed_checkout', 'b2b_cart_approval', 'post_delivery_review', 'expiring_quote', 'credit_limit_alert']) {
      expect(source).toContain(`id: '${id}'`)
    }
  })

  test('AI tools stay draft or read-only', () => {
    const source = read('ai-tools/commerce-pack.ts')
    expect(source).toContain('marketing_automation.promotions.list')
    expect(source).not.toContain('campaigns.publish')
    expect(read('ai-tools.ts')).toContain('marketingCommerceAiTools')
  })
})
