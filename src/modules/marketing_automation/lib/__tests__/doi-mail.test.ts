const sendEmail = jest.fn()
jest.mock('@open-mercato/shared/lib/email/send', () => ({ sendEmail: (...args: unknown[]) => sendEmail(...args) }))

import { doiConfirmUrl, sendDoiConfirmation } from '../doi-mail'
import type { MarketingForm } from '../../data/entities'

describe('DOI confirmation mail', () => {
  beforeEach(() => {
    sendEmail.mockReset()
    sendEmail.mockResolvedValue(undefined)
    process.env.APP_URL = 'https://shop.example'
  })

  it('builds a confirm URL that carries the token', () => {
    expect(doiConfirmUrl('abc')).toBe('https://shop.example/api/marketing_automation/public/doi/confirm?token=abc')
  })

  it('invokes the email transport with the confirm URL', async () => {
    const form = {
      confirmationEmailSubject: 'Confirm',
      confirmationEmailDocument: { html: '<a href="{{doi.confirmUrl}}">Confirm</a>' },
    } as unknown as MarketingForm
    await sendDoiConfirmation({
      form,
      email: 'ada@example.com',
      token: 'tok_1',
      expiresAt: new Date('2026-12-21T00:00:00.000Z'),
      tenantId: 't1',
      organizationId: 'o1',
    })
    expect(sendEmail).toHaveBeenCalledTimes(1)
    const payload = sendEmail.mock.calls[0][0] as { html: string; to: string }
    expect(payload.to).toBe('ada@example.com')
    expect(payload.html).toContain('https://shop.example/api/marketing_automation/public/doi/confirm?token=tok_1')
  })
})
