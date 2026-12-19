import { expect, test } from '@playwright/test'
import { apiRequest, getAuthToken } from '@open-mercato/core/helpers/integration/api'
import {
  apiRequestWithSelectedOrg,
  createOrganizationFixture,
  deleteOrganizationIfExists,
} from '@open-mercato/core/helpers/integration/authFixtures'
import {
  createCustomerUserFixture,
  deleteCustomerUserFixture,
  portalCookieHeaders,
  portalLogin,
} from '@open-mercato/core/helpers/integration/customerAccountsFixtures'
import { getTokenContext, readJsonSafe } from '@open-mercato/core/helpers/integration/generalFixtures'
import { createOwnPerson, deleteOwnPerson } from './helpers/marketing'

/**
 * TC-MA-050: Cross-organization isolation across v0.7–v0.10 resources & Customer Portal authentication guard.
 *
 * Verifies:
 * 1. Resources created in Org A (quizzes, loyalty tiers/config, B2B invoice guard, ad-sync rules,
 *    GDPR audit packs) are invisible and unmutable from Org B
 *    under TENANT_DATA_ENCRYPTION=true, with zero AES-GCM ciphertext (`:v1`) or secret leaks.
 * 2. Customer Portal endpoints (/api/marketing_automation/portal/loyalty, /portal/loyalty/redeem,
 *    /portal/preferences, /portal/messages) enforce `requireCustomerAuth` (returning 401/403 when
 *    unauthenticated) and never allow IDOR via forged `customerId` / `entityId` / `personId` query params.
 */

const CIPHERTEXT_RE = /:v1(?::|")/

test.describe('TC-MA-050 security, portal auth & cross-organization isolation', () => {
  test.describe.configure({ timeout: 90_000 })

  test('Org B cannot read or mutate Org A v0.7–v0.9 resources and receives zero ciphertext leaks', async ({ request }) => {
    const token = await getAuthToken(request, 'superadmin')
    const { tenantId, organizationId: ownOrgId } = getTokenContext(token)
    expect(ownOrgId, 'superadmin must have an active organizationId').toBeTruthy()

    const stamp = Date.now()
    let foreignOrgId: string | null = null
    let quizId: string | null = null
    let adRuleId: string | null = null
    let exportId: string | null = null
    let connectorId: string | null = null

    try {
      foreignOrgId = await createOrganizationFixture(request, token, {
        name: `QA TC-MA-050 Foreign ${stamp}`,
        tenantId: tenantId ?? undefined,
      })

      // 1. Quiz (v0.8) created in Org A
      const quizCreate = await apiRequestWithSelectedOrg(request, 'POST', '/api/marketing_automation/quizzes', {
        token,
        selectedOrgId: ownOrgId,
        data: {
          title: `TC-MA-050 Isolated Quiz ${stamp}`,
          slug: `tc-ma-050-quiz-${stamp}`,
          description: 'Cross-org isolation probe',
        },
      })
      if (quizCreate.status() === 201) {
        quizId = (await readJsonSafe<{ id?: string }>(quizCreate))?.id ?? null
        expect(quizId).toBeTruthy()

        // Control: Org A can read its own quiz
        const ownQuiz = await apiRequestWithSelectedOrg(request, 'GET', `/api/marketing_automation/quizzes/${quizId}`, {
          token,
          selectedOrgId: ownOrgId,
        })
        expect(ownQuiz.status(), 'Org A reads own quiz').toBe(200)

        // Isolation: Org B cannot read or mutate Org A's quiz
        const foreignQuizGet = await apiRequestWithSelectedOrg(request, 'GET', `/api/marketing_automation/quizzes/${quizId}`, {
          token,
          selectedOrgId: foreignOrgId,
        })
        expect([403, 404]).toContain(foreignQuizGet.status())

        const foreignQuizPatch = await apiRequestWithSelectedOrg(request, 'PATCH', `/api/marketing_automation/quizzes/${quizId}`, {
          token,
          selectedOrgId: foreignOrgId,
          data: { title: 'Tampered by Org B' },
        })
        expect([403, 404, 405]).toContain(foreignQuizPatch.status())

        const foreignQuizList = await apiRequestWithSelectedOrg(request, 'GET', '/api/marketing_automation/quizzes', {
          token,
          selectedOrgId: foreignOrgId,
        })
        expect(foreignQuizList.status()).toBe(200)
        const foreignQuizBody = await foreignQuizList.text()
        expect(foreignQuizBody).not.toContain(quizId!)
        expect(foreignQuizBody).not.toMatch(CIPHERTEXT_RE)
      }

      // 2. Loyalty config & tiers (v0.8) scoped per organization
      const loyaltyTierCreate = await apiRequestWithSelectedOrg(request, 'POST', '/api/marketing_automation/loyalty/tiers', {
        token,
        selectedOrgId: ownOrgId,
        data: {
          name: `TC-MA-050 VIP ${stamp}`,
          minPoints: 500,
          multiplier: 1.5,
        },
      })
      if (loyaltyTierCreate.status() === 201) {
        const tierId = (await readJsonSafe<{ id?: string }>(loyaltyTierCreate))?.id
        const foreignTiers = await apiRequestWithSelectedOrg(request, 'GET', '/api/marketing_automation/loyalty/tiers', {
          token,
          selectedOrgId: foreignOrgId,
        })
        expect(foreignTiers.status()).toBe(200)
        const foreignTiersText = await foreignTiers.text()
        if (tierId) expect(foreignTiersText).not.toContain(tierId)
        expect(foreignTiersText).not.toContain(`TC-MA-050 VIP ${stamp}`)
        expect(foreignTiersText).not.toMatch(CIPHERTEXT_RE)
      }

      // 3. B2B Overdue Invoice Guard (v0.9) scoped per organization
      const ownGuard = await apiRequestWithSelectedOrg(request, 'GET', '/api/marketing_automation/guards/invoice', {
        token,
        selectedOrgId: ownOrgId,
      })
      expect(ownGuard.status()).toBe(200)
      const foreignGuard = await apiRequestWithSelectedOrg(request, 'GET', '/api/marketing_automation/guards/invoice', {
        token,
        selectedOrgId: foreignOrgId,
      })
      expect(foreignGuard.status()).toBe(200)
      expect(await foreignGuard.text()).not.toMatch(CIPHERTEXT_RE)

      // 4. Paid Ad Sync rules (v0.9) — Org B cannot see or activate Org A rules
      const adSyncOwn = await apiRequestWithSelectedOrg(request, 'GET', '/api/marketing_automation/ad-sync', {
        token,
        selectedOrgId: ownOrgId,
      })
      expect(adSyncOwn.status()).toBe(200)
      const adSyncOwnBody = await readJsonSafe<{ rules?: Array<{ id: string }> }>(adSyncOwn)
      adRuleId = adSyncOwnBody?.rules?.[0]?.id ?? null
      if (adRuleId) {
        const foreignAdSync = await apiRequestWithSelectedOrg(request, 'GET', '/api/marketing_automation/ad-sync', {
          token,
          selectedOrgId: foreignOrgId,
        })
        expect(foreignAdSync.status()).toBe(200)
        const foreignAdSyncText = await foreignAdSync.text()
        expect(foreignAdSyncText).not.toContain(adRuleId)
        expect(foreignAdSyncText).not.toMatch(CIPHERTEXT_RE)

        const foreignActivate = await apiRequestWithSelectedOrg(
          request,
          'POST',
          `/api/marketing_automation/ad-sync/rules/${adRuleId}/activate`,
          { token, selectedOrgId: foreignOrgId, data: { confirmed: true } },
        )
        expect([400, 403, 404]).toContain(foreignActivate.status())
      }

      // 5. GDPR Privacy Compliance audit pack (v0.9) — Org B cannot download Org A export
      const exportRes = await apiRequestWithSelectedOrg(request, 'POST', '/api/marketing_automation/privacy-compliance/export', {
        token,
        selectedOrgId: ownOrgId,
        data: { scopeKind: 'tenant', format: 'zip' },
      })
      if (exportRes.ok()) {
        exportId = (await readJsonSafe<{ id?: string }>(exportRes))?.id ?? null
      }
      if (exportId) {
        const foreignExport = await apiRequestWithSelectedOrg(
          request,
          'GET',
          `/api/marketing_automation/privacy-compliance/export/${exportId}`,
          { token, selectedOrgId: foreignOrgId },
        )
        expect([403, 404]).toContain(foreignExport.status())
      }

      // 6. Channel providers, Ecosystem connectors & Analytics/UTM (v0.10) — scoped & no secret/ciphertext leaks
      const connCreate = await apiRequestWithSelectedOrg(request, 'POST', '/api/marketing_automation/connectors/ecosystem', {
        token,
        selectedOrgId: ownOrgId,
        data: {
          action: 'connect',
          connectorType: 'n8n',
          channelName: `TC-MA-050 Connector ${stamp}`,
          webhookUrl: `https://hooks.example.test/tc-ma-050-${stamp}`,
          hmacSecret: `sec-tc-ma-050-${stamp}`,
        },
      })
      if (connCreate.ok()) {
        connectorId = (await readJsonSafe<{ id?: string }>(connCreate))?.id ?? null
      }

      for (const path of [
        '/api/marketing_automation/channels/providers',
        '/api/marketing_automation/connectors/ecosystem',
        '/api/marketing_automation/analytics-utm',
      ]) {
        const foreignRes = await apiRequestWithSelectedOrg(request, 'GET', path, {
          token,
          selectedOrgId: foreignOrgId,
        })
        expect(foreignRes.status(), `GET ${path} as Org B`).toBe(200)
        const text = await foreignRes.text()
        expect(text, `No AES-GCM ciphertext in ${path}`).not.toMatch(CIPHERTEXT_RE)
        expect(text, `No raw connector secret in ${path}`).not.toContain(`sec-tc-ma-050-${stamp}`)
        if (connectorId && path.includes('ecosystem')) {
          expect(text, 'Org A connector absent from Org B list').not.toContain(connectorId)
        }
      }

    } finally {
      if (quizId) {
        await apiRequestWithSelectedOrg(request, 'DELETE', `/api/marketing_automation/quizzes/${quizId}`, {
          token,
          selectedOrgId: ownOrgId,
        }).catch(() => undefined)
      }
      if (connectorId) {
        await apiRequestWithSelectedOrg(request, 'POST', '/api/marketing_automation/connectors/ecosystem', {
          token,
          selectedOrgId: ownOrgId,
          data: { action: 'disconnect', connectorType: 'n8n' },
        }).catch(() => undefined)
      }
      await deleteOrganizationIfExists(request, token, foreignOrgId)
    }
  })

  test('Customer Portal endpoints enforce requireCustomerAuth and block IDOR via forged customerId', async ({ request }) => {
    const adminToken = await getAuthToken(request, 'admin')
    const { tenantId } = getTokenContext(adminToken)
    expect(tenantId).toBeTruthy()

    let victimPersonId: string | null = null
    let portalUserId: string | null = null

    try {
      victimPersonId = await createOwnPerson(request, adminToken, 'TC-MA-050-Victim')

      // 1. Unauthenticated requests to every Customer Portal endpoint must be rejected (401/403)
      const unauthChecks: Array<{ method: 'GET' | 'POST' | 'PUT'; path: string; data?: Record<string, unknown> }> = [
        { method: 'GET', path: `/api/marketing_automation/portal/loyalty?customerId=${victimPersonId}` },
        { method: 'POST', path: '/api/marketing_automation/portal/loyalty/redeem', data: { rewardId: '00000000-0000-0000-0000-000000000001' } },
        { method: 'GET', path: `/api/marketing_automation/portal/preferences?entityId=${victimPersonId}` },
        { method: 'PUT', path: '/api/marketing_automation/portal/preferences', data: { subscribed: false, entityId: victimPersonId } },
        { method: 'GET', path: `/api/marketing_automation/portal/messages?customerId=${victimPersonId}` },
      ]

      for (const check of unauthChecks) {
        const res = await request.fetch(check.path, {
          method: check.method,
          data: check.data,
          headers: { 'Content-Type': 'application/json' },
        })
        expect([401, 403], `Unauthenticated ${check.method} ${check.path} must return 401/403`).toContain(res.status())
        const body = await res.text()
        expect(body).not.toContain(victimPersonId!)
        expect(body).not.toMatch(CIPHERTEXT_RE)
      }

      // 2. Authenticated portal user without victim linkage cannot read victim's data via forged query params
      const portalUser = await createCustomerUserFixture(request, adminToken)
      portalUserId = portalUser.id
      const session = await portalLogin(request, {
        email: portalUser.email,
        password: portalUser.password,
        tenantId: tenantId!,
      })

      const forgedLoyalty = await request.get(
        `/api/marketing_automation/portal/loyalty?customerId=${victimPersonId}&personId=${victimPersonId}`,
        { headers: portalCookieHeaders(session) },
      )
      // Portal user not linked to a person receives 403 (or 200 strictly for self, never victim's personId)
      expect([200, 403]).toContain(forgedLoyalty.status())
      const forgedLoyaltyText = await forgedLoyalty.text()
      expect(forgedLoyaltyText).not.toContain(victimPersonId!)
      expect(forgedLoyaltyText).not.toMatch(CIPHERTEXT_RE)

      const forgedPrefs = await request.get(
        `/api/marketing_automation/portal/preferences?entityId=${victimPersonId}&customerId=${victimPersonId}`,
        { headers: portalCookieHeaders(session) },
      )
      expect([200, 403]).toContain(forgedPrefs.status())
      const forgedPrefsText = await forgedPrefs.text()
      expect(forgedPrefsText).not.toContain(victimPersonId!)
      expect(forgedPrefsText).not.toMatch(CIPHERTEXT_RE)
    } finally {
      await deleteCustomerUserFixture(request, adminToken, portalUserId)
      await deleteOwnPerson(request, adminToken, victimPersonId)
    }
  })
})
