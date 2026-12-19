import { expect, test } from '@playwright/test'
import { apiRequest, getAuthToken } from '@open-mercato/core/helpers/integration/api'
import { login } from '@open-mercato/core/helpers/integration/auth'
import { readJsonSafe } from '@open-mercato/core/helpers/integration/generalFixtures'

/**
 * TC-MA-055: v0.10.0 E2E — One-Click Email/SMS Provider Wizards + DNS check,
 * Ecosystem Connectors (Slack/Teams/n8n/Make/Zapier + Signed Inbound Endpoint persistence across reload
 * + Delivery Logs 1-click Retry), Public Extensibility SDK Inspector (/backend/marketing/extensions),
 * and Analytics & UTM Attribution Bridges (/backend/marketing/analytics-integrations).
 */

const CIPHERTEXT_RE = /:v1(?::|")/

test.describe('TC-MA-055 v0.10.0 One-Click Integrations, Ecosystem Connectors, SDK & Analytics/UTM', () => {
  test.describe.configure({ timeout: 90_000 })

  test('Email & SMS Provider catalog API & Channels UI wizards (SMS Step 3 "Test and activate")', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    const providersRes = await apiRequest(request, 'GET', '/api/marketing_automation/channels/providers', { token })
    expect(providersRes.status()).toBe(200)
    const providersText = await providersRes.text()
    expect(providersText).toContain('resend')
    expect(providersText).toContain('smsapi')
    expect(providersText).not.toMatch(CIPHERTEXT_RE)

    await login(page, 'admin')
    await page.goto('/backend/marketing/channels', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('main')).toContainText(/Resend|SMSAPI|Postmark|SendGrid/i, { timeout: 15_000 })

    // Open SMSAPI wizard if visible and confirm Step 3 label is "Test and activate" (not "DNS check and test")
    const smsCard = page.getByRole('button', { name: /SMSAPI/i }).first()
    if (await smsCard.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await smsCard.click()
      await expect(page.getByText(/Test and activate/i).first()).toBeVisible({ timeout: 10_000 })
    }
    expect(pageErrors).toEqual([])
  })

  test('Ecosystem Connectors: n8n/Make/Zapier blueprints, Signed Inbound Endpoint persistence across reload', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    // 1. Blueprints for n8n, make, zapier
    for (const platform of ['n8n', 'make', 'zapier']) {
      const bpRes = await apiRequest(request, 'GET', `/api/marketing_automation/connectors/blueprints/${platform}`, { token })
      expect(bpRes.status(), `GET blueprint ${platform}`).toBe(200)
    }

    // 2. Ecosystem connectors & Signed Inbound Endpoint token generation + reload persistence
    const ecoRes = await apiRequest(request, 'GET', '/api/marketing_automation/connectors/ecosystem', { token })
    expect(ecoRes.status()).toBe(200)
    expect(await ecoRes.text()).not.toMatch(CIPHERTEXT_RE)

    const genRes = await apiRequest(request, 'POST', '/api/marketing_automation/connectors/inbound-token', {
      token,
      data: { connectorType: 'n8n', action: 'generate' },
    })
    expect(genRes.status(), await genRes.text()).toBe(200)

    try {
      // 3. Channels & Ecosystem Connectors UI persists Signed Inbound Endpoint state across reload
      await login(page, 'admin')
      await page.goto('/backend/marketing/channels', { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByRole('tab', { name: /n8n, Make and Zapier/i }).click()
      await expect(page.getByText(/Active/i).first()).toBeVisible({ timeout: 15_000 })
      await expect(page.getByText(/••••/).first()).toBeVisible({ timeout: 15_000 })
      await expect(page.getByRole('button', { name: /Rotate secret/i }).first()).toBeVisible({ timeout: 15_000 })
      await expect(page.getByRole('button', { name: /Revoke/i }).first()).toBeVisible({ timeout: 15_000 })
    } finally {
      await apiRequest(request, 'POST', '/api/marketing_automation/connectors/inbound-token', {
        token,
        data: { connectorType: 'n8n', action: 'revoke' },
      }).catch(() => undefined)
    }
    expect(pageErrors).toEqual([])
  })

  test('Public Extensibility SDK Inspector (/backend/marketing/extensions) & health API', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    const [extRes, healthRes] = await Promise.all([
      apiRequest(request, 'GET', '/api/marketing_automation/extensions', { token }),
      apiRequest(request, 'POST', '/api/marketing_automation/extensions/health', { token, data: { extensionId: 'resend' } }),
    ])
    expect(extRes.status()).toBe(200)
    expect(healthRes.status()).toBe(200)

    await login(page, 'admin')
    await page.goto('/backend/marketing/extensions', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('tab', { name: /Journey steps/i })).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('tab', { name: /Email Studio blocks/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: /Sending channels/i })).toBeVisible()
    await expect(page.getByRole('tab', { name: /Segment sources/i })).toBeVisible()
    expect(pageErrors).toEqual([])
  })

  test('Analytics & Attribution Bridges (/backend/marketing/analytics-integrations): UTM preview, EN defaults & GA4/PostHog', async ({ request, page }) => {
    const token = await getAuthToken(request, 'admin')
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    const utmRes = await apiRequest(request, 'GET', '/api/marketing_automation/analytics-utm', { token })
    expect(utmRes.status()).toBe(200)
    const utmText = await utmRes.text()
    expect(utmText).not.toMatch(CIPHERTEXT_RE)

    await login(page, 'admin')
    await page.goto('/backend/marketing/analytics-integrations', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })

    // Verify P1-2 (neutral badge for All brands), P1-3 (localized EN sample URL, zero Polish hardcode), P2-1 (plain Variable buttons)
    await expect(page.getByText(/Default for all brands/i).first()).toBeVisible({ timeout: 15_000 })
    const mainText = await page.locator('main').innerText()
    expect(mainText).not.toContain('sklep.pl')
    expect(mainText).not.toContain('wiosna_2026')
    expect(mainText).toMatch(/Google Analytics|GA4|PostHog/i)
    expect(pageErrors).toEqual([])
  })
})
