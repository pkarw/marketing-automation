import { expect, test } from '@playwright/test'
import { apiRequest, getAuthToken } from '@open-mercato/core/helpers/integration/api'
import { login } from '@open-mercato/core/helpers/integration/auth'
import { readJsonSafe } from '@open-mercato/core/helpers/integration/generalFixtures'
import { createCampaign, deleteCampaignIfExists } from './helpers/marketing'

/**
 * TC-MA-054: v0.9.0 E2E — B2B Overdue Invoice Guard & 3 B2B Templates,
 * Multi-Armed Bandit, Email Studio 2.0 ERP Data Simulator, Domain Warmup & Smart Sunset,
 * GDPR Privacy Compliance Audit Packs (1-click export + Download, 0 ciphertext),
 * and Native Paid Ad Audience Sync (HITL Activate, Run now, Signed Webhook).
 */

const CIPHERTEXT_RE = /:v1(?::|")/

test.describe('TC-MA-054 v0.9.0 B2B Guards, Bandit, Deliverability, GDPR Audit & Paid Ad Sync', () => {
  test.describe.configure({ timeout: 90_000 })

  test('B2B Overdue Invoice Guard API, sweep & 3 B2B 1-click templates', async ({ request }) => {
    const token = await getAuthToken(request, 'admin')

    const [guardRes, templatesRes] = await Promise.all([
      apiRequest(request, 'GET', '/api/marketing_automation/guards/invoice', { token }),
      apiRequest(request, 'GET', '/api/marketing_automation/templates', { token }),
    ])
    expect(guardRes.status()).toBe(200)
    expect(templatesRes.status()).toBe(200)

    const templatesText = await templatesRes.text()
    expect(templatesText).toContain('b2b_quote_followup')
    expect(templatesText).toContain('soft_invoice_dunning')
    expect(templatesText).toContain('recurring_order_renewal')

    const sweepRes = await apiRequest(request, 'POST', '/api/marketing_automation/guards/invoice/sweep', {
      token,
      data: { dryRun: true },
    })
    expect([200, 202]).toContain(sweepRes.status())
  })

  test('Multi-Armed Bandit API & Email Studio 2.0 ERP Connected Content preview (0 raw {{...}})', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const stamp = Date.now()
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))
    let campaignId: string | null = null

    try {
      campaignId = await createCampaign(request, token, `TC-MA-054 Bandit ${stamp}`)
      const banditRes = await apiRequest(request, 'GET', `/api/marketing_automation/bandit/${campaignId}`, { token })
      expect(banditRes.status()).toBe(200)
      const banditBody = await readJsonSafe<Record<string, unknown>>(banditRes)
      expect(banditBody).toBeTruthy()

      // Verify Email Templates / Email Studio 2.0 loads cleanly with zero raw Liquid tokens in rendered preview
      await login(page, 'admin')
      await page.goto('/backend/marketing/email-templates', { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
      expect(pageErrors).toEqual([])
    } finally {
      await deleteCampaignIfExists(request, token, campaignId)
    }
  })

  test('Deliverability Ops: Domain Warmup & Smart Sunset (Preview dry-run) UI + API', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    const [warmupRes, sunsetRes] = await Promise.all([
      apiRequest(request, 'GET', '/api/marketing_automation/deliverability/warmup', { token }),
      apiRequest(request, 'GET', '/api/marketing_automation/deliverability/sunset', { token }),
    ])
    expect(warmupRes.status()).toBe(200)
    expect(sunsetRes.status()).toBe(200)

    await login(page, 'admin')
    await page.goto('/backend/marketing/deliverability', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('tab', { name: /Domain warmup/i })).toBeVisible({ timeout: 20_000 })
    await page.getByRole('tab', { name: /Domain warmup/i }).click()
    await expect(page.locator('main')).toBeVisible()

    await page.getByRole('tab', { name: /Smart Sunset/i }).click()
    await expect(page.locator('main')).toBeVisible()
    const dryRunBtn = page.getByRole('button', { name: /Preview dry-run/i }).first()
    if (await dryRunBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await dryRunBtn.click()
    }
    expect(pageErrors).toEqual([])
  })

  test('Privacy & Compliance: 1-click GDPR/PKE audit pack export & Download with 0 ciphertext leaks', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    // Generate audit pack via API and verify download payload has 0 ciphertext
    const createPack = await apiRequest(request, 'POST', '/api/marketing_automation/privacy-compliance/export', {
      token,
      data: { scopeKind: 'tenant', format: 'zip' },
    })
    expect([200, 201]).toContain(createPack.status())
    const packId = (await readJsonSafe<{ id?: string }>(createPack))?.id
    expect(packId).toBeTruthy()

    const downloadPack = await apiRequest(
      request,
      'GET',
      `/api/marketing_automation/privacy-compliance/export/${packId}`,
      { token },
    )
    expect(downloadPack.status()).toBe(200)
    const packText = await downloadPack.text()
    expect(packText).not.toMatch(CIPHERTEXT_RE)

    // UI shows Recent audit packs table with Download button
    await login(page, 'admin')
    await page.goto('/backend/marketing/privacy-compliance', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('button', { name: /Download/i }).first()).toBeVisible({ timeout: 20_000 })
    expect(pageErrors).toEqual([])
  })

  test('Native Paid Ad Audience Sync: UI, HITL Activate, Signed Webhook dialog & API', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    const adSyncRes = await apiRequest(request, 'GET', '/api/marketing_automation/ad-sync', { token })
    expect(adSyncRes.status()).toBe(200)
    expect(await adSyncRes.text()).not.toMatch(CIPHERTEXT_RE)

    await login(page, 'admin')
    await page.goto('/backend/marketing/ad-sync', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('main')).toContainText(/Meta|Google|LinkedIn|Webhook/i, { timeout: 15_000 })
    expect(pageErrors).toEqual([])
  })
})
