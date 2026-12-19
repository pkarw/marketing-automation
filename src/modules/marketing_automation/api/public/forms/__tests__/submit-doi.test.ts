import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const submitSource = readFileSync(join(__dirname, '..', '[slug]', 'submit', 'route.ts'), 'utf8')
const confirmSource = readFileSync(join(__dirname, '..', '..', 'doi', 'confirm', 'route.ts'), 'utf8')

describe('double opt-in public submit', () => {
  it('flushes the submission before creating a DOI token', () => {
    const persistAt = submitSource.indexOf('em.persist(submission)')
    const flushAt = submitSource.indexOf('await em.flush()', persistAt)
    const tokenAt = submitSource.indexOf('em.create(MarketingDoiToken')
    expect(persistAt).toBeGreaterThan(-1)
    expect(flushAt).toBeGreaterThan(persistAt)
    expect(tokenAt).toBeGreaterThan(flushAt)
  })

  it('never returns the raw token in the public JSON', () => {
    expect(submitSource).not.toMatch(/token \}/)
    expect(submitSource).toContain('pending: true')
    expect(submitSource).toContain('sendDoiConfirmation')
  })

  it('sends the confirmation through the email transport with the confirm URL', () => {
    const mail = readFileSync(join(__dirname, '..', '..', '..', '..', 'lib', 'doi-mail.ts'), 'utf8')
    expect(mail).toContain("from '@open-mercato/shared/lib/email/send'")
    expect(mail).toContain('doi/confirm?token=')
    expect(mail).toContain('sendEmail')
  })

  it('confirming consumes the token and completes the submission', () => {
    expect(confirmSource).toContain('completeSubmission')
    expect(confirmSource).toContain('row.consumedAt = new Date()')
  })
})
