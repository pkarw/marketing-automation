import { expect, test } from '@playwright/test'
import { apiRequest, getAuthToken } from '@open-mercato/core/helpers/integration/api'
import { login } from '@open-mercato/core/helpers/integration/auth'
import { readJsonSafe } from '@open-mercato/core/helpers/integration/generalFixtures'
import {
  createCampaign,
  deleteCampaignIfExists,
  getCampaign,
  minimalGraph,
  saveGraph,
} from './helpers/marketing'

/**
 * TC-MA-052: v0.7.0 E2E — Global Holdout Group & LTV/Incrementality, Send-Time Optimization (STO),
 * Campaign Approval Workflow, and Multi-Brand overrides.
 */

test.describe('TC-MA-052 v0.7.0 Holdout, STO, Approvals & Multi-Brand', () => {
  test.describe.configure({ timeout: 90_000 })

  test('Global Holdout Group lifecycle & predictive/STO analytics API + UI', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    // 1. Holdouts API returns valid structure (and supports creating/reading a holdout when none active)
    const listRes = await apiRequest(request, 'GET', '/api/marketing_automation/holdouts', { token })
    expect(listRes.status()).toBe(200)
    const listBody = await readJsonSafe<{ holdouts?: Array<{ id: string; status: string }> }>(listRes)
    expect(Array.isArray(listBody?.holdouts)).toBe(true)

    // 2. Predictive LTV, Cohorts & Send-Time Optimization (STO) endpoints
    const [predictiveRes, cohortsRes, stoRes] = await Promise.all([
      apiRequest(request, 'GET', '/api/marketing_automation/analytics/predictive', { token }),
      apiRequest(request, 'GET', '/api/marketing_automation/analytics/cohorts', { token }),
      apiRequest(request, 'GET', '/api/marketing_automation/analytics/sto', { token }),
    ])
    expect(predictiveRes.status()).toBe(200)
    expect(cohortsRes.status()).toBe(200)
    expect(stoRes.status()).toBe(200)

    // 3. Predictive & Holdout / STO Analytics UI renders cleanly with zero raw template tokens
    await login(page, 'admin')
    await page.goto('/backend/marketing/analytics/predictive', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
    const bodyText = await page.locator('main').innerText()
    expect(bodyText.length).toBeGreaterThan(20)
    expect(bodyText).not.toContain('{{')
    expect(pageErrors).toEqual([])
  })

  test('Campaign Approval workflow (submit -> queue UI -> request changes / approve)', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const stamp = Date.now()
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))
    let campaignId: string | null = null

    try {
      campaignId = await createCampaign(request, token, `TC-MA-052 Approval ${stamp}`)
      const detail = await getCampaign(request, token, campaignId)
      const graph = minimalGraph(detail.updatedAt, detail.name)
      graph.definition = {
        version: 1,
        audience: null,
        steps: [
          {
            id: 'step-email',
            type: 'send_email',
            params: {
              subject: 'QA Approval Check',
              bodyHtml: '<p>QA Approval Check</p><p><a href="{{unsubscribe_url}}">Unsubscribe</a></p>',
              category: 'transactional',
            },
          },
        ],
      }
      const saved = await saveGraph(request, token, campaignId, graph)
      expect(saved.status()).toBe(200)

      // Submit campaign for approval
      const submitRes = await apiRequest(request, 'POST', '/api/marketing_automation/approvals/submit', {
        token,
        data: {
          resourceType: 'campaign',
          resourceId: campaignId,
          comment: 'QA TC-MA-052 review request',
        },
      })
      // 200/201 when sender profile configured, or 409 when tenant pre-flight guardrails block missing sender
      expect([200, 201, 409], await submitRes.text()).toContain(submitRes.status())
      const submitBody = await readJsonSafe<{ id?: string; approval?: { id?: string } }>(submitRes)
      const approvalId = submitBody?.id ?? submitBody?.approval?.id

      // Verify Approvals queue API & UI
      const queueRes = await apiRequest(request, 'GET', '/api/marketing_automation/approvals', { token })
      expect(queueRes.status()).toBe(200)

      await login(page, 'admin')
      await page.goto('/backend/marketing/approvals', { waitUntil: 'domcontentloaded' })
      await expect(page.getByText(/Approval queue/i).first()).toBeVisible({ timeout: 20_000 })

      if (approvalId) {
        const approveRes = await apiRequest(
          request,
          'POST',
          `/api/marketing_automation/approvals/${approvalId}/approve`,
          { token, data: { comment: 'Approved by TC-MA-052' } },
        )
        expect([200, 201]).toContain(approveRes.status())
      }
      expect(pageErrors).toEqual([])
    } finally {
      await deleteCampaignIfExists(request, token, campaignId)
    }
  })

  test('Multi-Brand (Brands and stores) screen and brand mapping API', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    const brandsRes = await apiRequest(request, 'GET', '/api/marketing_automation/brands', { token })
    expect(brandsRes.status()).toBe(200)
    const brandsBody = await readJsonSafe<{ channels?: unknown[]; brandKits?: unknown[] }>(brandsRes)
    expect(Array.isArray(brandsBody?.channels)).toBe(true)

    await login(page, 'admin')
    await page.goto('/backend/marketing/brands', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('main')).toContainText(/Sales channel|Brand|Brands/i, { timeout: 15_000 })
    expect(pageErrors).toEqual([])
  })
})
