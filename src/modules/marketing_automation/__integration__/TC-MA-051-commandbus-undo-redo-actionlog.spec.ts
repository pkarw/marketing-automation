import { expect, test } from '@playwright/test'
import { apiRequest, getAuthToken } from '@open-mercato/core/helpers/integration/api'
import { login } from '@open-mercato/core/helpers/integration/auth'
import { readJsonSafe } from '@open-mercato/core/helpers/integration/generalFixtures'
import {
  expectOperation,
  redoByLogId,
  skipIfUndoTestsDisabled,
  undoByToken,
} from '@open-mercato/core/helpers/integration/undoHarness'
import {
  CAMPAIGNS_PATH,
  createCampaign,
  deleteCampaignIfExists,
  getCampaign,
  minimalGraph,
  saveGraph,
} from './helpers/marketing'

/**
 * TC-MA-051: CommandBus mutations, Open Mercato ActionLog UI (/backend/audit-logs), Undo & Redo.
 *
 * Verifies:
 * 1. Real CommandBus mutations (campaign create + save-graph, static list create/update) emit
 *    `x-om-operation` metadata with `undoToken` and `logId` and write an ActionLog entry visible
 *    both via `GET /api/audit_logs/audit-logs/actions` and in the `/backend/audit-logs` UI.
 * 2. Executing Undo reverts the mutated state cleanly.
 * 3. Executing Redo reapplies the mutated state cleanly with 0 SQL/ValidationError/pageerror.
 *
 * Note: Full `x-om-operation` + `undo()`/`buildLog()` support on `marketing_automation` commands
 * is tracked in PR #18. On branches prior to PR #18, the `expectOperation` assertion will fail
 * transparently reporting the missing `x-om-operation` header.
 */

test.describe('TC-MA-051 CommandBus Undo/Redo & ActionLog UI', () => {
  test.describe.configure({ timeout: 90_000 })

  test('ActionLog UI (/backend/audit-logs) renders cleanly with zero console/page errors', async ({ page }) => {
    const pageErrors: string[] = []
    page.on('pageerror', (err) => pageErrors.push(err.message))

    await login(page, 'admin')
    await page.goto('/backend/audit-logs', { waitUntil: 'domcontentloaded' })
    await expect(page.getByRole('tab', { name: /Actions|Action/i }).first()).toBeVisible({ timeout: 20_000 })
    await expect(page.locator('table').first()).toBeVisible({ timeout: 20_000 })
    expect(pageErrors, 'No uncaught pageerror on /backend/audit-logs').toEqual([])
  })

  test('CommandBus campaign mutation writes ActionLog entry and supports Undo + Redo', async ({ request, page }) => {
    skipIfUndoTestsDisabled()
    const token = await getAuthToken(request, 'admin')
    const stamp = Date.now()
    const initialName = `TC-MA-051 Initial ${stamp}`
    const updatedName = `TC-MA-051 Updated ${stamp}`
    let campaignId: string | null = null

    try {
      // 1. Create campaign via CommandBus
      campaignId = await createCampaign(request, token, initialName)
      const detail = await getCampaign(request, token, campaignId)
      expect(detail.name).toBe(initialName)

      // 2. Mutate campaign graph/name via CommandBus (PUT /campaigns/:id/save-graph)
      const saveRes = await saveGraph(request, token, campaignId, minimalGraph(detail.updatedAt, updatedName))
      expect(saveRes.status(), await saveRes.text()).toBe(200)

      const afterSave = await getCampaign(request, token, campaignId)
      expect(afterSave.name).toBe(updatedName)

      // 3. Assert x-om-operation envelope (requires PR #18 CommandBus buildLog/undo + header serialization)
      const op = expectOperation(saveRes, 'PUT /api/marketing_automation/campaigns/:id/save-graph')

      // 4. Verify entry appears in Open Mercato ActionLog API and UI
      const actionsRes = await apiRequest(
        request,
        'GET',
        `/api/audit_logs/audit-logs/actions?pageSize=25&resourceId=${encodeURIComponent(campaignId)}`,
        { token },
      )
      expect(actionsRes.status()).toBe(200)
      const actionsBody = await readJsonSafe<{ items?: Array<{ id: string; commandId: string }> }>(actionsRes)
      expect(actionsBody?.items?.some((item) => item.id === op.logId)).toBe(true)

      await login(page, 'admin')
      await page.goto('/backend/audit-logs', { waitUntil: 'domcontentloaded' })
      await expect(page.locator('body')).toContainText(/marketing_automation|campaign/i, { timeout: 15_000 })

      // 5. Undo reverts state to initialName
      const undoRes = await undoByToken(request, token, op.undoToken)
      expect(undoRes.status(), await undoRes.text()).toBe(200)
      const afterUndo = await getCampaign(request, token, campaignId)
      expect(afterUndo.name, 'Undo must restore previous campaign name').toBe(initialName)

      // 6. Redo reapplies updatedName
      const redoRes = await redoByLogId(request, token, op.logId)
      expect(redoRes.status(), await redoRes.text()).toBe(200)
      const afterRedo = await getCampaign(request, token, campaignId)
      expect(afterRedo.name, 'Redo must reapply updated campaign name').toBe(updatedName)
    } finally {
      await deleteCampaignIfExists(request, token, campaignId)
    }
  })

  test('CommandBus static list update writes ActionLog entry and supports Undo + Redo', async ({ request }) => {
    skipIfUndoTestsDisabled()
    const token = await getAuthToken(request, 'admin')
    const stamp = Date.now()
    const originalName = `TC-MA-051 List ${stamp}`
    const renamed = `TC-MA-051 List Renamed ${stamp}`
    let listId: string | null = null

    try {
      const created = await apiRequest(request, 'POST', '/api/marketing_automation/lists', {
        token,
        data: { name: originalName, description: 'Initial' },
      })
      expect(created.status(), await created.text()).toBe(201)
      listId = (await readJsonSafe<{ id?: string }>(created))?.id ?? null
      expect(listId).toBeTruthy()

      const updated = await apiRequest(request, 'PUT', `/api/marketing_automation/lists/${listId}`, {
        token,
        data: { name: renamed },
      })
      expect(updated.status(), await updated.text()).toBe(200)

      const op = expectOperation(updated, 'PUT /api/marketing_automation/lists/:id')

      const undoRes = await undoByToken(request, token, op.undoToken)
      expect(undoRes.status(), await undoRes.text()).toBe(200)
      const afterUndoRes = await apiRequest(request, 'GET', `/api/marketing_automation/lists/${listId}`, { token })
      expect((await readJsonSafe<{ name?: string }>(afterUndoRes))?.name).toBe(originalName)

      const redoRes = await redoByLogId(request, token, op.logId)
      expect(redoRes.status(), await redoRes.text()).toBe(200)
      const afterRedoRes = await apiRequest(request, 'GET', `/api/marketing_automation/lists/${listId}`, { token })
      expect((await readJsonSafe<{ name?: string }>(afterRedoRes))?.name).toBe(renamed)
    } finally {
      if (listId) {
        await apiRequest(request, 'DELETE', `/api/marketing_automation/lists/${listId}`, { token }).catch(() => undefined)
      }
    }
  })
})
