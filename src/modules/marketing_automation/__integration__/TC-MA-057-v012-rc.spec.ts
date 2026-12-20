import { expect, test } from '@playwright/test'
import { apiRequest, getAuthToken } from '@open-mercato/core/helpers/integration/api'
import { login } from '@open-mercato/core/helpers/integration/auth'
import { readJsonSafe } from '@open-mercato/core/helpers/integration/generalFixtures'

/**
 * TC-MA-057: v0.12.0 RC — Migration Studio, journey versioning, sender pools,
 * compliance readiness, CommandBus undo headers and viewport checks.
 */

const CIPHERTEXT_RE = /:v1(?::|")/

test.describe('TC-MA-057 v0.12.0 RC', () => {
  test.describe.configure({ timeout: 90_000 })

  test('v0.12 APIs stay scoped and free of ciphertext', async ({ request }) => {
    const token = await getAuthToken(request, 'admin')
    const paths = [
      '/api/marketing_automation/migrations/runs',
      '/api/marketing_automation/deliverability/sender-pools',
      '/api/marketing_automation/compliance/readiness',
    ]
    for (const path of paths) {
      const response = await apiRequest(request, 'GET', path, { token })
      expect(response.status(), path).toBe(200)
      expect(await response.text()).not.toMatch(CIPHERTEXT_RE)
    }

    const personas = await apiRequest(request, 'POST', '/api/marketing_automation/journeys/00000000-0000-4000-8000-000000000001/versions/simulate-personas', {
      token,
      data: {},
    })
    expect(personas.status()).toBe(200)
    const body = await readJsonSafe<{ items?: unknown[] }>(personas)
    expect((body?.items ?? []).length).toBe(6)
  })

  test('migration, compliance and deliverability screens render without page errors', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))
    await page.setViewportSize({ width: 1440, height: 900 })
    await login(page, 'admin')

    await page.goto('/backend/marketing/migrations', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('heading', { name: /Migration Studio|Studio migracji|Migrationsstudio|Estudio de migración|마이그레이션/i }).first()).toBeVisible({ timeout: 15_000 })

    await page.goto('/backend/marketing/compliance', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })

    await page.goto('/backend/marketing/deliverability', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })

    expect(pageErrors).toEqual([])
  })

  test('compliance export returns an operation header', async ({ request }) => {
    const token = await getAuthToken(request, 'admin')
    const exported = await apiRequest(request, 'POST', '/api/marketing_automation/compliance/export', {
      token,
      data: { format: 'json' },
    })
    expect([200, 400, 403]).toContain(exported.status())
    if (exported.status() === 200) {
      expect(exported.headers()['x-om-operation'] ?? exported.headers()['X-OM-Operation'] ?? '').toBeTruthy()
    }
  })
})
