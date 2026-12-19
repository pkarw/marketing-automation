const sendEmail = jest.fn()
const flush = jest.fn()
const persist = jest.fn()
const created: Array<Record<string, unknown>> = []

jest.mock('@open-mercato/shared/lib/email/send', () => ({ sendEmail: (...args: unknown[]) => sendEmail(...args) }))
jest.mock('@open-mercato/shared/lib/di/container', () => ({
  createRequestContainer: async () => ({
    resolve: (name: string) => {
      if (name === 'em') return em
      if (name === 'commandBus') return { execute: async () => ({ result: { entityId: 'person-1' } }) }
      return {}
    },
  }),
}))
jest.mock('../../../../lib/rate-limit.js', () => ({
  enforceMarketingRateLimit: async () => null,
  optOutRateLimitConfig: {},
}))
jest.mock('../../../../lib/email-index.js', () => ({
  findSubjectByEmailWithIndex: async () => 'person-1',
  upsertEmailIndex: async () => undefined,
}))
jest.mock('../../../../events.js', () => ({ emitMarketingAutomationEvent: async () => undefined }))

const form = {
  id: 'form-1',
  slug: 'newsletter',
  doubleOptInEnabled: true,
  consentText: null,
  confirmationEmailSubject: 'Confirm',
  confirmationEmailDocument: { html: '<a href="{{doi.confirmUrl}}">Confirm</a>' },
  staticListId: null,
  thankYouMessage: null,
  redirectUrl: null,
}

const submission = { id: undefined as string | undefined, status: 'pending_doi', payload: {}, contactId: null as string | null, confirmedAt: null as Date | null }
const tokenRow = { tokenHash: '', consumedAt: null as Date | null, expiresAt: new Date(Date.now() + 10000), submissionId: '', tenantId: 't1', organizationId: 'o1', email: 'ada@example.com' }

const em = {
  execute: async () => [{ id: 'o1', tenant_id: 't1' }],
  findOne: async (entity: { name?: string }, where: Record<string, unknown>) => {
    const name = entity?.name ?? ''
    if (name.includes('MarketingForm') && !name.includes('Submission')) return form
    if (name.includes('MarketingBrandKit')) return null
    if (name.includes('MarketingDoiToken')) return tokenRow.tokenHash ? tokenRow : null
    if (name.includes('MarketingFormSubmission')) return submission
    if (name.includes('MarketingStaticListMember')) return null
    return form
  },
  create: (_entity: unknown, data: Record<string, unknown>) => {
    const row = { ...data, id: data.submissionId ? 'token-1' : 'sub-1' }
    created.push(row)
    if (!data.submissionId) Object.assign(submission, row)
    if (data.tokenHash) Object.assign(tokenRow, row)
    return row
  },
  persist: (row: unknown) => { persist(row); return em },
  flush: async () => {
    flush()
    if (!submission.id) submission.id = 'sub-1'
  },
}

import { POST } from '../[slug]/submit/route'
import { GET as confirm } from '../../doi/confirm/route'

describe('DOI submit route', () => {
  beforeEach(() => {
    sendEmail.mockReset().mockResolvedValue(undefined)
    flush.mockReset()
    persist.mockReset()
    created.length = 0
    submission.id = undefined
    submission.status = 'pending_doi'
    tokenRow.tokenHash = ''
    tokenRow.consumedAt = null
    process.env.APP_URL = 'https://shop.example'
  })

  it('does not leak the token and sends the confirmation mail', async () => {
    const response = await POST(new Request('https://shop.example/api/marketing_automation/public/forms/newsletter/submit?org=acme', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'ada@example.com' }),
    }))
    const body = await response.json() as Record<string, unknown>
    expect(response.status).toBe(200)
    expect(body.token).toBeUndefined()
    expect(body.pending).toBe(true)
    expect(flush.mock.invocationCallOrder[0]).toBeLessThan(created.findIndex((row) => row.tokenHash) + 10)
    expect(sendEmail).toHaveBeenCalled()
    const mail = sendEmail.mock.calls[0][0] as { html: string }
    expect(mail.html).toContain('/api/marketing_automation/public/doi/confirm?token=')
  })

  it('confirming a token completes the pending submission', async () => {
    await POST(new Request('https://shop.example/api/marketing_automation/public/forms/newsletter/submit?org=acme', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'ada@example.com' }),
    }))
    const mail = sendEmail.mock.calls[0][0] as { html: string }
    const token = decodeURIComponent(mail.html.split('token=')[1]?.split(/["<&]/)[0] ?? '')
    const { createHash } = await import('node:crypto')
    tokenRow.tokenHash = createHash('sha256').update(token).digest('hex')
    tokenRow.submissionId = 'sub-1'
    const response = await confirm(new Request(`https://shop.example/api/marketing_automation/public/doi/confirm?token=${encodeURIComponent(token)}`))
    expect(response.status).toBe(200)
    expect(submission.status).toBe('completed')
  })
})
