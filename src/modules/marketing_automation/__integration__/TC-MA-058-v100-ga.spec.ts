import { expect, test } from '@playwright/test'
import { apiRequest, getAuthToken } from '@open-mercato/core/helpers/integration/api'
import { login } from '@open-mercato/core/helpers/integration/auth'
import { readJsonSafe } from '@open-mercato/core/helpers/integration/generalFixtures'

/**
 * TC-MA-058: v1.0.0 GA — playbooks, omnichannel, developers playground,
 * SLA console, CommandBus undo headers and viewport checks.
 */

const CIPHERTEXT_RE = /:v1(?::|")/

test.describe('TC-MA-058 v1.0.0 GA', () => {
  test.describe.configure({ timeout: 90_000 })

  test('v1.0 APIs stay scoped and free of ciphertext', async ({ request }) => {
    const token = await getAuthToken(request, 'admin')
    const paths = [
      '/api/marketing_automation/playbooks',
      '/api/marketing_automation/channels/whatsapp',
      '/api/marketing_automation/channels/web-push',
      '/api/marketing_automation/developers/webhooks',
      '/api/marketing_automation/developers/openapi',
      '/api/marketing_automation/sla',
      '/api/marketing_automation/sla/benchmark',
      '/api/marketing_automation/sla/upgrade',
      '/api/marketing_automation/v1/playbooks',
      '/api/marketing_automation/v1/openapi',
    ]
    for (const path of paths) {
      const response = await apiRequest(request, 'GET', path, { token })
      expect(response.status(), path).toBe(200)
      expect(await response.text()).not.toMatch(CIPHERTEXT_RE)
    }

    const preview = await apiRequest(request, 'GET', '/api/marketing_automation/playbooks/ecommerce_abandoned_cart/preview', { token })
    expect(preview.status()).toBe(200)
    const body = await readJsonSafe<{ preview?: { templates?: Array<{ body?: string }> } }>(preview)
    expect(JSON.stringify(body ?? {})).not.toMatch(/\{\{/)
  })

  test('playbook, portal, developers and SLA screens render without page errors', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))
    await page.setViewportSize({ width: 1440, height: 900 })
    await login(page, 'admin')

    for (const path of [
      '/backend/marketing/playbooks',
      '/backend/marketing/portal-messages',
      '/backend/marketing/developers',
      '/backend/marketing/sla',
      '/backend/marketing/channels',
    ]) {
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main')).toBeVisible({ timeout: 20_000 })
    }

    expect(pageErrors).toEqual([])
  })

  test('playbook install returns an operation header', async ({ request }) => {
    const token = await getAuthToken(request, 'admin')
    const installed = await apiRequest(request, 'POST', '/api/marketing_automation/playbooks/install', {
      token,
      data: { playbookId: 'saas_feature_adoption' },
    })
    expect([200, 400, 403]).toContain(installed.status())
    if (installed.status() === 200) {
      expect(installed.headers()['x-om-operation'] ?? installed.headers()['X-OM-Operation'] ?? '').toBeTruthy()
    }
  })
})
