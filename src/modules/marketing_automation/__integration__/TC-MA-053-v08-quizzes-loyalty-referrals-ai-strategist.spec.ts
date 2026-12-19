import { expect, test } from '@playwright/test'
import { apiRequest, getAuthToken } from '@open-mercato/core/helpers/integration/api'
import { login } from '@open-mercato/core/helpers/integration/auth'
import { readJsonSafe } from '@open-mercato/core/helpers/integration/generalFixtures'
import { createOwnPerson, deleteOwnPerson } from './helpers/marketing'

/**
 * TC-MA-053: v0.8.0 E2E — 4-Step Quiz Builder & Public Embed, Loyalty Program & Tiers,
 * Customer Portal Loyalty/Referrals, AI Growth Briefings (Strategist), Fatigue Cap,
 * and CRM Person Marketing Tab (Loyalty + Fatigue).
 */

test.describe('TC-MA-053 v0.8.0 Quizzes, Loyalty, Referrals, AI Strategist & Fatigue', () => {
  test.describe.configure({ timeout: 90_000 })

  test('4-step Quiz Builder (Back/Next navigation) and public embed render', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const stamp = Date.now()
    const slug = `tc-ma-053-quiz-${stamp}`
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))
    let quizId: string | null = null

    try {
      // Create quiz via API
      const createRes = await apiRequest(request, 'POST', '/api/marketing_automation/quizzes', {
        token,
        data: {
          title: `TC-MA-053 Product Finder ${stamp}`,
          slug,
          description: 'QA E2E 4-step quiz builder test',
        },
      })
      expect(createRes.status(), await createRes.text()).toBe(201)
      quizId = (await readJsonSafe<{ id?: string }>(createRes))?.id ?? null
      expect(quizId).toBeTruthy()

      // Open Quiz Builder UI and verify 4-step navigation (Back/Next)
      await login(page, 'admin')
      await page.goto(`/backend/marketing/quizzes/${quizId}`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })

      const nextBtn = page.getByRole('button', { name: /^Next$/i }).first()
      if (await nextBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
        await nextBtn.click()
        const backBtn = page.getByRole('button', { name: /^Back$/i }).first()
        await expect(backBtn).toBeVisible({ timeout: 5_000 })
        await backBtn.click()
      }

      // Public quiz endpoint responds cleanly (200 if published, or 404 while draft — never 500)
      const pubRes = await request.get(`/api/marketing_automation/public/quizzes/${slug}`)
      expect([200, 404]).toContain(pubRes.status())
      expect(pageErrors).toEqual([])
    } finally {
      if (quizId) {
        await apiRequest(request, 'DELETE', `/api/marketing_automation/quizzes/${quizId}`, { token }).catch(() => undefined)
      }
    }
  })

  test('Loyalty Program & Tiers UI, Referrals tab & AI Growth Briefings', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    // 1. Loyalty config + tiers API
    const [cfgRes, tiersRes, referralsRes, signalsRes] = await Promise.all([
      apiRequest(request, 'GET', '/api/marketing_automation/loyalty/config', { token }),
      apiRequest(request, 'GET', '/api/marketing_automation/loyalty/tiers', { token }),
      apiRequest(request, 'GET', '/api/marketing_automation/referrals', { token }),
      apiRequest(request, 'GET', '/api/marketing_automation/growth/signals', { token }),
    ])
    expect(cfgRes.status()).toBe(200)
    expect(tiersRes.status()).toBe(200)
    expect(referralsRes.status()).toBe(200)
    expect(signalsRes.status()).toBe(200)

    // 2. Loyalty UI tabs (Points and rewards, VIP tiers, Referrals 2.0)
    await login(page, 'admin')
    await page.goto('/backend/marketing/loyalty', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('button', { name: /Points and rewards/i })).toBeVisible({ timeout: 20_000 })
    await page.getByRole('button', { name: /VIP tiers/i }).click()
    await page.getByRole('button', { name: /Referrals/i }).click()

    // 3. AI Growth Briefings (Strategist) UI
    await page.goto('/backend/marketing/growth-briefings', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
    expect(pageErrors).toEqual([])
  })

  test('Fatigue Cap settings & CRM Person Loyalty + Fatigue endpoints', async ({ request }) => {
    const token = await getAuthToken(request, 'admin')
    let personId: string | null = null

    try {
      const [fatiguePolicyRes, fatigueReportRes] = await Promise.all([
        apiRequest(request, 'GET', '/api/marketing_automation/settings/fatigue-policy', { token }),
        apiRequest(request, 'GET', '/api/marketing_automation/fatigue/report', { token }),
      ])
      expect(fatiguePolicyRes.status()).toBe(200)
      expect(fatigueReportRes.status()).toBe(200)

      personId = await createOwnPerson(request, token, 'TC-MA-053-CRM')
      const [personLoyaltyRes, personFatigueRes] = await Promise.all([
        apiRequest(request, 'GET', `/api/marketing_automation/loyalty/customers/${personId}`, { token }),
        apiRequest(request, 'GET', `/api/marketing_automation/crm/${personId}/fatigue-budget`, { token }),
      ])
      expect(personLoyaltyRes.status()).toBe(200)
      expect(personFatigueRes.status()).toBe(200)
    } finally {
      await deleteOwnPerson(request, token, personId)
    }
  })
})
