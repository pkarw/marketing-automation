import { parseEspPayload, unwrapSns } from '../parse-payload'

const headers = new Headers()

describe('native ESP payloads', () => {
  it('reads a Resend bounce', () => {
    const parsed = parseEspPayload('resend', {
      type: 'email.bounced',
      data: { to: ['ada@example.com'], email_id: 're_1' },
    }, headers)
    expect(parsed).toMatchObject({ email: 'ada@example.com', kind: 'hard_bounce', eventKey: 're_1' })
  })

  it('reads a Resend complaint', () => {
    const parsed = parseEspPayload('resend', {
      type: 'email.complained',
      data: { to: ['ada@example.com'] },
    }, headers)
    expect(parsed.kind).toBe('spam_complaint')
  })

  it('reads a Postmark bounce and complaint', () => {
    expect(parseEspPayload('postmark', { Email: 'ada@example.com', RecordType: 'Bounce', MessageID: 'pm_1' }, headers))
      .toMatchObject({ email: 'ada@example.com', kind: 'hard_bounce', eventKey: 'pm_1' })
    expect(parseEspPayload('postmark', { Email: 'ada@example.com', RecordType: 'SpamComplaint' }, headers).kind)
      .toBe('spam_complaint')
  })

  it('unwraps SNS and reads SES bounce and complaint recipients', () => {
    const bounce = unwrapSns({
      Type: 'Notification',
      Message: JSON.stringify({ bounce: { bouncedRecipients: [{ emailAddress: 'ada@example.com' }] }, mail: { messageId: 'ses_1' } }),
    })
    expect(parseEspPayload('ses', bounce, headers)).toMatchObject({ email: 'ada@example.com', kind: 'hard_bounce', eventKey: 'ses_1' })
    expect(parseEspPayload('ses', {
      complaint: { complainedRecipients: [{ emailAddress: 'bob@example.com' }] },
    }, headers)).toMatchObject({ email: 'bob@example.com', kind: 'spam_complaint' })
  })

  it('detects an SNS subscription confirmation', () => {
    const parsed = parseEspPayload('ses', {
      Type: 'SubscriptionConfirmation',
      SubscribeURL: 'https://sns.eu-west-1.amazonaws.com/?Action=ConfirmSubscription',
    }, headers)
    expect(parsed.subscriptionUrl).toContain('sns.eu-west-1.amazonaws.com')
  })
})
