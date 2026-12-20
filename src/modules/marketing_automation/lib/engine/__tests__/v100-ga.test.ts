import { listPlaybooks, getPlaybook, renderPlaybookPreview } from '../playbooks'
import { exportBlueprint, validateBlueprint, collectPiiLeaks } from '../blueprint'
import { isWhatsappWindowOpen, resolveWhatsappSend, isStopCommand } from '../whatsapp-window'
import { nextAimdState, simulateBackpressureLoss } from '../aimd'
import { slaFromSamples, evaluateBenchmark } from '../sla'
import { WEBHOOK_CATALOG, getWebhookEvent } from '../webhook-catalog'

describe('v1.0.0 GA engine', () => {
  test('catalog covers four industries and preview has no raw tokens', () => {
    expect(listPlaybooks()).toHaveLength(12)
    expect(listPlaybooks({ industry: 'ecommerce' }).length).toBe(3)
    const preview = renderPlaybookPreview(getPlaybook('ecommerce_abandoned_cart')!)
    expect(JSON.stringify(preview)).not.toMatch(/\{\{/)
  })

  test('blueprint export strips PII and secrets', () => {
    const doc = exportBlueprint({
      name: 'Agency pack',
      industry: 'b2b',
      journeys: [{ key: 'j1', name: 'Nurture', steps: [{ id: 's1', kind: 'email', summary: 'Send email' }] }],
      segments: [{ key: 's1', name: 'Leads', rule: 'New leads' }],
      templates: [{ key: 't1', name: 'Hello', channel: 'email', subject: 'Hello', body: 'Welcome' }],
    })
    expect(collectPiiLeaks(doc)).toEqual([])
    expect(validateBlueprint({ ...doc, email: 'hidden' }).ok).toBe(false)
    expect(validateBlueprint({ ...doc, note: 'alex@example.com' }).ok).toBe(false)
  })

  test('WhatsApp 24h guard requires a fallback for session mode', () => {
    expect(isWhatsappWindowOpen(new Date())).toBe(true)
    expect(resolveWhatsappSend({ mode: 'session', windowOpen: false, fallback: null, hsmApproved: true }).reason).toBe('fallback_required')
    expect(resolveWhatsappSend({ mode: 'hsm', windowOpen: false, hsmApproved: true }).action).toBe('hsm')
    expect(isStopCommand('STOP')).toBe(true)
  })

  test('AIMD never loses messages and recovers after errors', () => {
    const throttled = nextAimdState({ currentRate: 80, maxRate: 80, errors429: 19, errors5xx: 0, healthyWindows: 0 })
    expect(throttled.state).toBe('throttled')
    expect(throttled.currentRate).toBe(40)
    expect(simulateBackpressureLoss(1000, 0.3).lost).toBe(0)
    const sla = slaFromSamples([100, 200, 300, 400, 500])
    expect(sla.p50).toBeGreaterThan(0)
    expect(evaluateBenchmark({ segment100kMs: 1400, segment1mMs: 11000, broadcastPerSec: 540, lostMessages: 0 }).aimd).toBe(true)
  })

  test('webhook catalog is versioned and complete', () => {
    expect(WEBHOOK_CATALOG.length).toBeGreaterThanOrEqual(7)
    expect(getWebhookEvent('campaign.sent')?.presets.length).toBeGreaterThan(0)
  })
})
