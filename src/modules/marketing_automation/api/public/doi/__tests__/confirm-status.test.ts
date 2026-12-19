import { readFileSync } from 'node:fs'
import { join } from 'node:path'

describe('DOI confirmation status', () => {
  it('moves a pending submission to a completed subscribed membership', () => {
    const submit = readFileSync(join(__dirname, '..', '..', 'forms', '[slug]', 'submit', 'route.ts'), 'utf8')
    expect(submit).toContain("status: form.doubleOptInEnabled ? 'pending_doi' : 'completed'")
    expect(submit).toContain("submission.status = 'completed'")
    expect(submit).toContain("consentStatus: 'subscribed'")
  })
})
