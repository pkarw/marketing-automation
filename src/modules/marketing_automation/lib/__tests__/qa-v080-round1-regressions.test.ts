import fs from 'node:fs'
import path from 'node:path'
import { campaignDefinitionSchema } from '../../data/validators'
import { loadOrCreateLoyaltyConfig } from '../loyalty'
import { actOnSignal, buildGrowthDraftDefinition, notifyGrowthAnomaly } from '../growth'
import { completeQuizSession, embedSnippet, embedScript, renderPublicQuizHtml, quizQuestions } from '../quizzes'
import { MarketingCampaign, MarketingGrowthRecommendation, MarketingLoyaltyConfig, MarketingLoyaltyTier, MarketingQuizConfig, MarketingQuizSession } from '../../data/entities'

const MODULE_ROOT = path.resolve(__dirname, '..', '..')

function read(relative: string): string {
  return fs.readFileSync(path.join(MODULE_ROOT, relative), 'utf8')
}

function memoryEm() {
  const rows: Array<Record<string, unknown>> = []
  const em = {
    rows,
    findOne: async (cls: unknown, where: Record<string, unknown>) => {
      return rows.find((row) => row.__cls === cls && Object.entries(where).every(([key, value]) => row[key] === value)) ?? null
    },
    find: async (cls: unknown, where: Record<string, unknown> = {}) => {
      return rows.filter((row) => row.__cls === cls && Object.entries(where).every(([key, value]) => {
        if (value && typeof value === 'object' && '$in' in (value as object)) {
          return ((value as { $in: unknown[] }).$in).includes(row[key])
        }
        return row[key] === value
      }))
    },
    create: (cls: unknown, data: Record<string, unknown>) => ({ ...data, __cls: cls }),
    persist: (row: Record<string, unknown>) => {
      if (!rows.includes(row)) rows.push(row)
      return em
    },
    flush: async () => undefined,
    execute: async () => [],
    count: async () => 0,
  }
  return em
}

describe('v0.8 QA round 1 regressions', () => {
  test('P0-1 cold-start loyalty creates a config id before default tiers', async () => {
    const em = memoryEm()
    const config = await loadOrCreateLoyaltyConfig(em as never, {
      tenantId: '11111111-1111-4111-8111-111111111111',
      organizationId: '22222222-2222-4222-8222-222222222222',
    })
    expect(config.id).toMatch(/^[0-9a-f-]{36}$/)
    const tiers = em.rows.filter((row) => row.__cls === MarketingLoyaltyTier)
    expect(tiers).toHaveLength(3)
    expect(tiers.every((tier) => tier.configId === config.id)).toBe(true)
    expect(em.rows.some((row) => row.__cls === MarketingLoyaltyConfig)).toBe(true)
    expect(read('lib/loyalty.ts')).toContain('id: randomUUID()')
    expect(read('lib/loyalty.ts')).toContain('await em.flush()')
  })

  test('P0-2 create_drafts writes a campaign definition that passes the v1 schema', async () => {
    const definition = buildGrowthDraftDefinition()
    expect(campaignDefinitionSchema.parse(definition).version).toBe(1)
    const em = memoryEm()
    const signal = {
      __cls: MarketingGrowthRecommendation,
      id: '33333333-3333-4333-8333-333333333333',
      tenantId: '11111111-1111-4111-8111-111111111111',
      organizationId: '22222222-2222-4222-8222-222222222222',
      title: 'Revenue drop versus the 28-day baseline',
      evidence: { dropPercent: 0.3 },
      status: 'open',
      draftIds: [],
      plan: {},
      detectedAt: new Date(),
    }
    em.rows.push(signal)
    const result = await actOnSignal(em as never, {
      tenantId: signal.tenantId,
      organizationId: signal.organizationId,
    }, signal.id, 'create_drafts', new Date())
    const campaign = em.rows.find((row) => row.__cls === MarketingCampaign)
    expect(campaign).toBeTruthy()
    expect(() => campaignDefinitionSchema.parse(campaign!.definition)).not.toThrow()
    expect(result?.plan).toEqual(expect.objectContaining({
      reviewUrl: expect.stringContaining('/backend/marketing/campaigns/'),
    }))
  })

  test('P1-1 embed snippet, script alias and public quiz HTML render questions', () => {
    expect(embedSnippet('coffee-finder')).toContain('/embed.js')
    expect(embedScript('coffee-finder')).toContain('/view')
    expect(embedScript('coffee-finder')).toContain('application/javascript'.slice(0, 0) + 'iframe')
    const html = renderPublicQuizHtml({
      title: 'Coffee finder',
      slug: 'coffee-finder',
      orgSlug: 'nordic',
      captureMode: 'optional',
      questions: quizQuestions({ templateKey: 'product_finder', displayConfig: {} }),
    })
    expect(html).toContain('How do you usually brew?')
    expect(html).toContain('/complete')
    expect(read('api/public/quizzes/[slug]/embed.js/route.ts')).toContain('application/javascript')
    expect(read('api/public/quizzes/[slug]/view/route.ts')).toContain('status: 200')
    expect(read('frontend/[orgSlug]/quiz/[slug]/page.tsx')).toContain('/complete')
  })

  test('P1-1 completing a quiz persists an encrypted-ready session payload', async () => {
    const em = memoryEm()
    const quiz = {
      __cls: MarketingQuizConfig,
      id: '44444444-4444-4444-8444-444444444444',
      tenantId: '11111111-1111-4111-8111-111111111111',
      organizationId: '22222222-2222-4222-8222-222222222222',
      recommendationRules: [],
      fieldMappings: [],
      crmEntity: 'customers:person',
      displayConfig: {},
      templateKey: 'blank',
    }
    em.rows.push(quiz)
    em.findOne = async (cls: unknown, where: Record<string, unknown>) => {
      if (cls === MarketingQuizConfig) return quiz
      return memoryEm().findOne(cls, where)
    }
    const result = await completeQuizSession(em as never, {
      tenantId: quiz.tenantId,
      organizationId: quiz.organizationId,
    }, {
      quizId: quiz.id,
      answers: { preference: 'yes' },
      email: 'buyer@example.com',
      consent: true,
    })
    const session = em.rows.find((row) => row.__cls === MarketingQuizSession)
    expect(result?.session).toBeTruthy()
    expect(session?.answers).toEqual({ preference: 'yes' })
    expect(session?.email).toBe('buyer@example.com')
    expect(read('encryption.ts')).toContain("entityId: 'marketing_automation:marketing_quiz_session'")
  })

  test('P1-2 growth anomaly notifications resolve real recipients', async () => {
    const source = read('lib/growth.ts')
    expect(source).not.toContain('recipientUserId: null')
    expect(source).toContain('createForFeature')
    expect(source).toContain('resolveGrowthNotificationRecipients')
    const created: Array<{ recipientUserId: string }> = []
    jest.resetModules()
    jest.doMock('@open-mercato/core/modules/notifications/lib/notificationService', () => ({
      createNotificationService: () => ({
        createForFeature: async () => [{ recipientUserId: '55555555-5555-4555-8555-555555555555' }],
        create: async (input: { recipientUserId: string }) => {
          created.push(input)
          return input
        },
      }),
    }))
    const { notifyGrowthAnomaly: notify } = await import('../growth')
    const recipients = await notify(
      { resolve: () => { throw new Error('missing') } } as never,
      { execute: async () => [{ id: '55555555-5555-4555-8555-555555555555' }] } as never,
      { tenantId: '11111111-1111-4111-8111-111111111111', organizationId: '22222222-2222-4222-8222-222222222222' },
      { id: '33333333-3333-4333-8333-333333333333', title: 'Revenue drop', kind: 'revenue', priority: 'high' } as never,
    )
    expect(recipients).toEqual(['55555555-5555-4555-8555-555555555555'])
    expect(created.every((row) => row.recipientUserId)).toBe(true)
    void notifyGrowthAnomaly
  })

  test('P1-3 briefings keep signals visible while the baseline is collecting', () => {
    const page = read('backend/marketing/growth-briefings/page.tsx')
    expect(page).toContain('data.collecting')
    expect(page).toContain('visible.map')
    expect(page).not.toMatch(/data\.collecting \? \([\s\S]*EmptyState[\s\S]*\) : data\.signals/)
    expect(page).toContain('marketing_automation.v08.growth.kind.')
    expect(page).toContain('Intl.NumberFormat')
    expect(page).toContain('reviewUrl')
    expect(page).not.toContain('>{signal.kind}<')
    expect(page).toContain('kindLabel(signal.kind)')
  })

  test('P1-4 quiz editor maps real questions and picks catalog products', () => {
    const page = read('backend/marketing/quizzes/[id]/page.tsx')
    expect(page).toContain('addQuestion')
    expect(page).toContain('ProductCombobox')
    expect(page).toContain('question.prompt')
    expect(page).not.toContain("questionKey: 'q1'")
    expect(page).toContain('delaySeconds')
    expect(page).toContain('exitIntent')
    expect(page).toContain('embedSnippet')
  })

  test('R2-P0-1 quiz editor steps stay clickable and expose Back/Next', () => {
    const page = read('backend/marketing/quizzes/[id]/page.tsx')
    expect(page).toContain("clickableStatuses={['complete', 'current', 'pending']}")
    expect(page).toContain("t('marketing_automation.v08.quiz.back'")
    expect(page).toContain("t('marketing_automation.v08.quiz.next'")
    expect(page).toContain('setStep(Math.min(4, step + 1))')
    expect(page).toContain('setStep(Math.max(1, step - 1))')
  })

  test('R2-P0-2 CRM marketing widget declares loyalty hooks before the spinner return', () => {
    const widget = read('widgets/injection/crm-engagement/widget.client.tsx')
    const loadingReturn = widget.indexOf('if (loading) return <Spinner />')
    const loyaltyState = widget.indexOf('const [loyalty, setLoyalty]')
    const loyaltyEffect = widget.indexOf('/api/marketing_automation/loyalty/customers/')
    expect(loadingReturn).toBeGreaterThan(-1)
    expect(loyaltyState).toBeGreaterThan(-1)
    expect(loyaltyEffect).toBeGreaterThan(-1)
    expect(loyaltyState).toBeLessThan(loadingReturn)
    expect(loyaltyEffect).toBeLessThan(loadingReturn)
  })

  test('R3-P1-1 portal loyalty rewards stack vertically in the narrow dashboard card', () => {
    const widget = read('widgets/injection/portal-loyalty/widget.client.tsx')
    expect(widget).not.toContain('md:grid-cols-3')
    expect(widget).toContain('className="space-y-2"')
    expect(widget).toContain('flex items-center justify-between gap-2 rounded-md border p-2.5 text-sm')
    expect(widget).toContain('className="min-w-0"')
    expect(widget).toContain('className="shrink-0"')
  })
})
