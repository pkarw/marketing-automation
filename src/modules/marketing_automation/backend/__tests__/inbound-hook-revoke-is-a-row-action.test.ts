import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const page = readFileSync(join(__dirname, '..', 'marketing', 'inbound-hooks', 'page.tsx'), 'utf8')

describe('inbound hook row actions', () => {
  test('Revoke lives in the DataTable rowActions slot, not a hand-built cell', () => {
    // A kebab stuffed into a data column gets clipped once the explanation text sits beside it, and
    // Playwright then cannot click Revoke. The table's own actions cell stays on screen.
    expect(page).toContain('rowActions={rowActions}')
    expect(page).not.toMatch(/id: 'actions'/)
  })

  test('Revoke is a destructive menu item and asks before it withdraws the URL', () => {
    expect(page).toContain("t('marketing_automation.hooks.revoke', 'Revoke')")
    expect(page).toContain('destructive: !row.revokedAt')
    expect(page).toContain('await confirm(')
    expect(page).toContain('{ConfirmDialogElement}')
  })
})
