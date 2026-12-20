import { expect, test } from '@playwright/test'
import { apiRequest, getAuthToken } from '@open-mercato/core/helpers/integration/api'
import { login } from '@open-mercato/core/helpers/integration/auth'
import { readJsonSafe } from '@open-mercato/core/helpers/integration/generalFixtures'

/**
 * TC-MA-056: v0.11.0 E2E — operations console, production readiness, revenue waterfall,
 * template revisions, quiet-hours simulation, and Guided Tours anchors / fallback.
 */

const CIPHERTEXT_RE = /:v1(?::|")/

test.describe('TC-MA-056 v0.11.0 Guided Tours and production depth', () => {
  test.describe.configure({ timeout: 90_000 })

  test('operations, health, waterfall and quiet-hours APIs stay scoped and free of ciphertext', async ({ request }) => {
    const token = await getAuthToken(request, 'admin')
    const paths = [
      '/api/marketing_automation/operations/dlq',
      '/api/marketing_automation/operations/idempotency',
      '/api/marketing_automation/operations/webhooks',
      '/api/marketing_automation/health',
      '/api/marketing_automation/revenue/waterfall',
      '/api/marketing_automation/settings/quiet-hours',
    ]
    for (const path of paths) {
      const response = await apiRequest(request, 'GET', path, { token })
      expect(response.status(), path).toBe(200)
      expect(await response.text()).not.toMatch(CIPHERTEXT_RE)
    }

    const simulate = await apiRequest(request, 'POST', '/api/marketing_automation/settings/quiet-hours/simulate', {
      token,
      data: { at: '2026-03-29T00:30:00.000Z', startHour: 22, endHour: 8, organizationTimeZone: 'Europe/Warsaw' },
    })
    expect(simulate.status()).toBe(200)

    const healthFix = await apiRequest(request, 'POST', '/api/marketing_automation/health/fix', {
      token,
      data: { action: 'test_queue_ping' },
    })
    expect(healthFix.status(), await healthFix.text()).toBe(200)
    expect(healthFix.headers()['x-om-operation'] ?? healthFix.headers()['X-OM-Operation'] ?? '').toBeTruthy()
  })

  test('operations, readiness and setup screens render with tour fallback or anchors', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))
    await login(page, 'admin')

    await page.goto('/backend/marketing/operations', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('tab', { name: /DLQ|Idempotency|webhook/i }).first()).toBeVisible({ timeout: 15_000 })

    await page.goto('/backend/marketing/readiness', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('main')).toContainText(/%|readiness|Gotowość|Bereitschaft|Preparación|준비/i)

    await page.goto('/backend/marketing/setup', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
    const guide = page.getByRole('button', { name: /Guide|Przewodnik|Leitfaden|Guía|가이드/i })
    const map = page.getByText(/Quick module map|Szybka mapa|Modulkarte|Mapa rápido|빠른 모듈/i)
    await expect(guide.or(map).first()).toBeVisible({ timeout: 15_000 })

    await page.goto('/backend/marketing/channels', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-tour="marketing_automation.channels.provider-grid"]')).toBeVisible({ timeout: 15_000 })

    await page.goto('/backend/marketing/segments', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-tour="marketing_automation.segments.rule-builder"]')).toBeVisible({ timeout: 15_000 })

    await page.goto('/backend/marketing/consents', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-tour="marketing_automation.consents.status-table"]')).toBeVisible({ timeout: 15_000 })

    expect(pageErrors).toEqual([])
  })

  test('DLQ replay mutation returns an operation header when a row exists or a validation error otherwise', async ({ request }) => {
    const token = await getAuthToken(request, 'admin')
    const list = await apiRequest(request, 'GET', '/api/marketing_automation/operations/dlq', { token })
    expect(list.status()).toBe(200)
    const body = await readJsonSafe<{ items?: Array<{ id: string }> }>(list)
    const id = body?.items?.[0]?.id
    const replay = await apiRequest(request, 'POST', '/api/marketing_automation/operations/dlq/replay', {
      token,
      data: { ids: id ? [id] : ['00000000-0000-4000-8000-000000000000'] },
    })
    expect([200, 400, 404]).toContain(replay.status())
    if (replay.status() === 200) {
      expect(replay.headers()['x-om-operation'] ?? '').toBeTruthy()
    }
  })
})
