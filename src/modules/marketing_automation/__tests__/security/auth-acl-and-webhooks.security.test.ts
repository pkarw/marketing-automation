import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.resolve(__dirname, '../..')

const PORTAL_ROUTES = [
  'api/portal/loyalty/route.ts',
  'api/portal/loyalty/redeem/route.ts',
  'api/portal/messages/route.ts',
  'api/portal/messages/[id]/event/route.ts',
  'api/portal/preferences/route.ts',
  'api/portal/web-push/subscribe/route.ts',
]

describe('SEC-05 portal customer auth', () => {
  it.each(PORTAL_ROUTES)('%s opts out of staff auth and enforces the customer session', (file) => {
    const source = fs.readFileSync(path.join(MODULE_ROOT, file), 'utf8')
    const helper = fs.readFileSync(path.join(MODULE_ROOT, 'lib/portal-auth.ts'), 'utf8')
    // OM v0.12 catch-all dispatcher treats missing/true requireAuth as staff auth.
    expect(source).toMatch(/requireAuth:\s*false/)
    expect(source).toContain('requireCustomerAuth: true')
    expect(source).toContain('requireCustomerFeatures:')
    expect(source.includes('getCustomerAuthFromRequest') || source.includes('resolvePortalCustomer')).toBe(true)
    expect(helper).toContain('getCustomerAuthFromRequest')
    expect(helper).toContain('throwOnPortalUnavailable: true')
    expect(helper).toContain('requireCustomerFeature')
    expect(helper).toContain('status: 401')
    expect(source).toContain('subjectEntityId')
    expect(source).not.toMatch(/searchParams\.get\(['"]customerId['"]\)/)
  })

  it('loyalty queries keep tenant and organization scope', () => {
    const source = fs.readFileSync(path.join(MODULE_ROOT, 'lib/loyalty.ts'), 'utf8')
    expect(source).toContain('organizationId: scope.organizationId')
    expect(source).toContain('findOneWithDecryption')
    expect(source).toContain('withMarketingXactLock')
    expect(source).toContain('LockMode.PESSIMISTIC_WRITE')
  })
})

describe('SEC-02 ESP webhook source contracts', () => {
  const source = fs.readFileSync(path.join(MODULE_ROOT, 'api/webhooks/esp/[provider]/route.ts'), 'utf8')

  it('verifies SNS signatures for SES and never trusts hinted tenant scope', () => {
    expect(source).toContain('verifySnsMessage')
    expect(source).toContain('confirmSnsSubscription')
    expect(source).not.toContain("provider !== 'ses'")
    expect(source).not.toContain('hinted.tenantId')
    expect(source).toContain('.fork()')
    expect(source).toContain('isUniqueViolation')
    expect(source).toContain('deferAfterTransactionCommit')
  })
})

describe('SEC-08 body caps and portal rate limits', () => {
  it('public and webhook JSON readers use the bounded body helper', () => {
    for (const file of [
      'api/webhooks/esp/[provider]/route.ts',
      'api/webhooks/test/route.ts',
      'api/public/forms/[slug]/submit/route.ts',
      'api/public/quizzes/[slug]/complete/route.ts',
      'api/portal/loyalty/redeem/route.ts',
      'api/portal/preferences/route.ts',
      'api/portal/messages/[id]/event/route.ts',
    ]) {
      const source = fs.readFileSync(path.join(MODULE_ROOT, file), 'utf8')
      expect(source.includes('readBoundedJson') || source.includes('readBoundedText')).toBe(true)
    }
  })

  it('portal write routes fail closed on rate limit', () => {
    for (const file of [
      'api/portal/loyalty/redeem/route.ts',
      'api/portal/preferences/route.ts',
      'api/portal/messages/[id]/event/route.ts',
    ]) {
      const source = fs.readFileSync(path.join(MODULE_ROOT, file), 'utf8')
      expect(source).toContain("posture: 'fail-closed'")
      expect(source).toContain('portalRateLimitConfig')
    }
  })
})

describe('SEC-09 GDPR erasure of encrypted entities', () => {
  it('does not nativeUpdate encrypted campaign runs, survey prompts or list members', () => {
    const source = fs.readFileSync(path.join(MODULE_ROOT, 'lib/gdpr.ts'), 'utf8')
    expect(source).not.toMatch(/nativeUpdate\(MarketingCampaignRun/)
    expect(source).not.toMatch(/nativeUpdate\(MarketingSurveyPrompt/)
    expect(source).not.toMatch(/nativeUpdate\(MarketingStaticListMember/)
    expect(source).toContain('findWithDecryption(em, MarketingCampaignRun')
    expect(source).toContain('normalizedEmailHash')
    expect(source).toContain('triggerContext = null')
  })
})
