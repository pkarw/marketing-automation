import { hashForLookup } from '@open-mercato/shared/lib/encryption/aes'
import {
  MarketingFormSubmission,
  MarketingStaticList,
  MarketingStaticListMember,
} from '../data/entities'
import { marketingEmailLookupHash, normalizeMarketingEmail } from '../lib/email-lookup'
import {
  createMarketingAutomationPostEraseHandler,
  createMarketingAutomationPrivacyHandler,
} from '../lib/privacy'

const TENANT_ID = '11111111-1111-4111-8111-111111111111'
const ORG_ID = '22222222-2222-4222-8222-222222222222'
const PERSON_ID = '33333333-3333-4333-8333-333333333333'
const EMAIL = 'lead@example.com'

describe('privacy lookup against host context-free email hashes', () => {
  const previous = process.env.TENANT_DATA_ENCRYPTION

  beforeAll(() => {
    process.env.TENANT_DATA_ENCRYPTION = 'true'
  })

  afterAll(() => {
    if (previous === undefined) delete process.env.TENANT_DATA_ENCRYPTION
    else process.env.TENANT_DATA_ENCRYPTION = previous
  })

  it('finds, exports, and erases list members and form submissions hashed without a custom context', async () => {
    const hostHash = hashForLookup(normalizeMarketingEmail(EMAIL))
    expect(marketingEmailLookupHash(EMAIL)).toBe(hostHash)

    const member = Object.assign(new MarketingStaticListMember(), {
      id: '44444444-4444-4444-8444-444444444451',
      tenantId: TENANT_ID,
      organizationId: ORG_ID,
      listId: '55555555-5555-4555-8555-555555555551',
      contactId: PERSON_ID,
      email: EMAIL,
      normalizedEmailHash: hostHash,
      consentStatus: 'pending',
      addedAt: new Date(),
    })
    const submission = Object.assign(new MarketingFormSubmission(), {
      id: '44444444-4444-4444-8444-444444444452',
      tenantId: TENANT_ID,
      organizationId: ORG_ID,
      formId: '55555555-5555-4555-8555-555555555552',
      email: EMAIL,
      normalizedEmailHash: hostHash,
      payload: { email: EMAIL },
      status: 'completed',
      contactId: PERSON_ID,
      submittedAt: new Date(),
    })
    const list = Object.assign(new MarketingStaticList(), {
      id: member.listId,
      tenantId: TENANT_ID,
      organizationId: ORG_ID,
      name: 'Leads',
      memberCount: 1,
    })

    const store = {
      members: [member] as MarketingStaticListMember[],
      submissions: [submission] as MarketingFormSubmission[],
    }

    const matchesHash = (where: Record<string, unknown>, hash: string) => {
      const clause = where.normalizedEmailHash as { $in?: string[] } | string | undefined
      if (!clause) return true
      if (typeof clause === 'string') return clause === hash
      return Array.isArray(clause.$in) ? clause.$in.includes(hash) : true
    }

    const em = {
      find: jest.fn(async (entity: unknown, where: Record<string, unknown> = {}) => {
        if (entity === MarketingStaticListMember) {
          return store.members.filter((row) => matchesHash(where, row.normalizedEmailHash) || (where.$or as unknown[] | undefined)?.some((clause) => matchesHash(clause as Record<string, unknown>, row.normalizedEmailHash)))
        }
        if (entity === MarketingFormSubmission) {
          return store.submissions.filter((row) => matchesHash(where, row.normalizedEmailHash) || (where.$or as unknown[] | undefined)?.some((clause) => matchesHash(clause as Record<string, unknown>, row.normalizedEmailHash)))
        }
        if (entity === MarketingStaticList) return [list]
        return []
      }),
      findOne: jest.fn(async () => null),
      count: jest.fn(async (entity: unknown) => {
        if (entity === MarketingStaticListMember) return store.members.length
        return 0
      }),
      nativeDelete: jest.fn(async (entity: unknown, where: { id?: { $in?: string[] } }) => {
        const ids = where.id?.$in ?? []
        if (entity === MarketingStaticListMember) {
          store.members = store.members.filter((row) => !ids.includes(row.id))
        }
        if (entity === MarketingFormSubmission) {
          store.submissions = store.submissions.filter((row) => !ids.includes(row.id))
        }
        return ids.length
      }),
      remove: jest.fn((row: { id?: string }) => {
        store.members = store.members.filter((member) => member.id !== row.id)
        store.submissions = store.submissions.filter((submission) => submission.id !== row.id)
      }),
      nativeUpdate: jest.fn(async () => 0),
      persist: jest.fn(),
      create: jest.fn((_entity: unknown, data: unknown) => data),
      execute: jest.fn(async () => undefined),
      flush: jest.fn(async () => undefined),
    }

    const handler = createMarketingAutomationPrivacyHandler(em as never)
    const request = {
      scope: { tenantId: TENANT_ID, organizationId: ORG_ID },
      lookup: { emails: [EMAIL] },
    }

    const subjects = await handler.findSubjects!(request.scope, request.lookup)
    expect(subjects).toEqual([{ kind: 'customers:person', id: PERSON_ID }])

    const exported = await handler.exportSubject(request)
    expect(exported.sections.map((section) => section.key)).toEqual(expect.arrayContaining([
      'marketing_static_list_members',
      'marketing_form_submissions',
    ]))

    const erased = await handler.eraseSubject!(request, { dryRun: false, mode: 'hard_delete' })
    expect(erased.deleted).toBeGreaterThanOrEqual(2)
    expect(store.members).toEqual([])
    expect(store.submissions).toEqual([])

    const post = createMarketingAutomationPostEraseHandler(em as never)
    await post.postErase!({
      scope: request.scope,
      mode: 'hard_delete',
      subjects: [{ kind: 'customers:person', id: PERSON_ID }],
      touchedRefs: [],
      deletedRefs: [],
      anonymizedRefs: [],
      filesToDelete: [],
    }, { dryRun: false })
    expect(list.memberCount).toBe(0)
  })
})
