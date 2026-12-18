import { validateCampaign } from '../validation'
import { starterTemplate } from '../../lib/email/starter-templates'

const email = (id: string, params: Record<string, unknown> = {}) => ({
  id,
  type: 'send_email',
  params: { subject: 'Hello', bodyHtml: '<p>Hi</p>{{unsubscribeUrl}}', ...params },
})

describe('validateCampaign', () => {
  test('flags a campaign with no triggers and a wait of zero', () => {
    const issues = validateCampaign({
      triggers: [],
      steps: [{ id: 'w', type: 'wait', params: { minutes: 0 } }, email('e', { subject: '', bodyHtml: '' })],
    })
    expect(issues.some((issue) => issue.nodeId === 'trigger-entry' && issue.severity === 'error')).toBe(true)
    expect(issues.some((issue) => issue.nodeId === 'w' && issue.messageKey.endsWith('waitPositive'))).toBe(true)
    expect(issues.some((issue) => issue.nodeId === 'e' && issue.severity === 'error')).toBe(true)
  })

  test('warns on an empty branch, a missing unsubscribe link and an unknown placeholder', () => {
    const issues = validateCampaign({
      triggers: [{ kind: 'event', eventId: 'customers.person.created' }],
      steps: [{
        id: 'sp',
        type: 'split',
        params: {
          variants: [
            { key: 'a', weight: 1, steps: [email('a1', { bodyHtml: '<p>Hi {{customer.nmae}}</p>' })] },
            { key: 'b', weight: 1, steps: [] },
          ],
        },
      }],
      blockKeys: [],
    })
    expect(issues.some((issue) => issue.nodeId === 'sp' && issue.messageKey.endsWith('emptyBranch'))).toBe(true)
    expect(issues.some((issue) => issue.nodeId === 'a1' && issue.messageKey.endsWith('missingUnsubscribe'))).toBe(true)
    expect(issues.some((issue) => issue.nodeId === 'a1' && issue.messageKey.endsWith('unknownPlaceholder'))).toBe(true)
  })

  test('a fallback keeps an unknown path from being a warning, and a missing block is an error', () => {
    const issues = validateCampaign({
      triggers: [{ kind: 'event', eventId: 'customers.person.created' }],
      steps: [email('e', { bodyHtml: '<p>{{customer.nmae | default: "there"}} {{block:missing}}</p>{{unsubscribeUrl}}' })],
      blockKeys: ['footer'],
    })
    expect(issues.some((issue) => issue.messageKey.endsWith('unknownPlaceholder'))).toBe(false)
    expect(issues.some((issue) => issue.messageKey.endsWith('unknownBlock'))).toBe(true)
  })

  test('an unsubscribe link inside a known content block is enough', () => {
    const issues = validateCampaign({
      triggers: [{ kind: 'event', eventId: 'customers.person.created' }],
      steps: [email('e', { bodyHtml: '<p>Hello</p>{{block:brand-footer}}' })],
      blockKeys: ['brand-footer'],
      blockHtml: { 'brand-footer': '<p><a href="{{unsubscribeUrl}}">Unsubscribe</a></p>' },
    })
    expect(issues.some((issue) => issue.messageKey.endsWith('missingUnsubscribe'))).toBe(false)
  })

  test('a block document with a footer unsubscribe link is valid copy', () => {
    const issues = validateCampaign({
      triggers: [{ kind: 'event', eventId: 'customers.person.created' }],
      steps: [email('doc', {
        bodyHtml: '',
        emailDocument: {
          version: 1,
          editorMode: 'blocks',
          defaultLocale: 'en',
          sections: [{
            id: 's',
            layout: '100',
            columns: [{
              id: 'c',
              widthPct: 100,
              blocks: [{ id: 'f', type: 'footer', companyLine: 'Acme', unsubscribeLabel: 'Unsubscribe' }],
            }],
          }],
          localeOverrides: { pl: { bodyHtml: '<p>Cześć</p><a href="{{unsubscribeUrl}}">Wypisz</a>' } },
        },
      })],
      stepsMeta: [{ type: 'send_email', uiFields: [{ name: 'bodyHtml', kind: 'textarea', required: true }] }],
    })
    expect(issues.filter((issue) => issue.nodeId === 'doc')).toEqual([])
  })

  test('starter merge tags in a block email are not unrecognized placeholders', () => {
    const issues = validateCampaign({
      triggers: [{ kind: 'event', eventId: 'customers.person.created' }],
      steps: [email('welcome', {
        bodyHtml: '',
        emailDocument: {
          version: 1,
          editorMode: 'blocks',
          defaultLocale: 'en',
          sections: [{
            id: 's',
            layout: '100',
            columns: [{
              id: 'c',
              widthPct: 100,
              blocks: [
                { id: 'h', type: 'heading', level: 'h1', text: 'Welcome, {{customer.displayName | default: "there"}}' },
                { id: 'b', type: 'button', label: 'Visit', href: '{{shopUrl}}' },
                { id: 'f', type: 'footer', companyLine: '{{brand.companyLine}}', unsubscribeLabel: 'Unsubscribe' },
              ],
            }],
          }],
        },
      })],
    })
    expect(issues.some((issue) => issue.messageKey.endsWith('unknownPlaceholder'))).toBe(false)
    expect(issues.some((issue) => issue.messageKey.endsWith('missingUnsubscribe'))).toBe(false)
  })

  test('a starter block email does not wear an unrecognized-placeholder badge', () => {
    const issues = validateCampaign({
      triggers: [{ kind: 'event', eventId: 'customers.person.created' }],
      steps: [email('welcome', {
        bodyHtml: '',
        subject: 'Welcome, {{firstName}}',
        emailDocument: starterTemplate('welcome'),
      })],
    })
    expect(issues.filter((issue) => issue.nodeId === 'welcome')).toEqual([])
  })

  test('a content block that also has no unsubscribe link still warns', () => {
    const issues = validateCampaign({
      triggers: [{ kind: 'event', eventId: 'customers.person.created' }],
      steps: [email('e', { bodyHtml: '<p>Hello</p>{{block:brand-footer}}' })],
      blockKeys: ['brand-footer'],
      blockHtml: { 'brand-footer': '<p>Thanks for reading.</p>' },
    })
    expect(issues.some((issue) => issue.nodeId === 'e' && issue.messageKey.endsWith('missingUnsubscribe'))).toBe(true)
  })

  test('a split with one readable lane is an error', () => {
    const issues = validateCampaign({
      triggers: [{ kind: 'event', eventId: 'customers.person.created' }],
      steps: [{ id: 'sp', type: 'split', params: { variants: [{ key: 'a', weight: 1, steps: [] }] } }],
    })
    expect(issues.some((issue) => issue.nodeId === 'sp' && issue.severity === 'error')).toBe(true)
  })
})
