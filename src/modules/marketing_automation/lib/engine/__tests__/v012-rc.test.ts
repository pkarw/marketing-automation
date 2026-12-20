import { transpileTemplate, detectZipBomb, neverOverwriteUnsubscribed, assertSuppressionFirst } from '../migration-transpiler'
import { assignCanaryVersion, canaryBucket, diffJourneyDefinitions, evaluateJourneyGates, simulatePersonas } from '../journey-ops'
import { evaluatePoolCircuit, evaluateBimi, maskEmail, transactionalAutoPauseForbidden } from '../sender-pools'
import { encryptionGate, privacyGate, scoreCompliance } from '../compliance-gates'

describe('v0.12 RC engine', () => {
  test('transpiles Klaviyo, Mailchimp and HubSpot tokens into Open Mercato pills', () => {
    expect(transpileTemplate('klaviyo', 'Hi {{ first_name }} {% unsubscribe %}').html).toContain('customer.firstName')
    expect(transpileTemplate('mailchimp', '*|EMAIL|* *|UNSUB|*').html).toContain('unsubscribe_url')
    expect(transpileTemplate('hubspot', '{{ contact.EMAIL }}').pills[0]?.fallback).toMatch(/email/i)
  })

  test('keeps suppression first and never overwrites unsubscribed', () => {
    expect(assertSuppressionFirst(['suppression', 'contact'])).toBe(true)
    expect(neverOverwriteUnsubscribed('unsubscribed', 'subscribed')).toBe('unsubscribed')
    expect(detectZipBomb({ compressedBytes: 10, uncompressedBytes: 1000, fileCount: 2 })).toBe('ratio_exceeded')
  })

  test('canary assignment is deterministic and personas stop on the expected gates', () => {
    const first = canaryBucket('person-1', 'journey-1')
    expect(canaryBucket('person-1', 'journey-1')).toBe(first)
    expect(assignCanaryVersion({ personId: 'p', journeyId: 'j', canaryPercent: 0, liveVersionId: 'live', canaryVersionId: 'canary' })).toBe('live')
    const results = simulatePersonas()
    expect(results).toHaveLength(6)
    expect(results.find((row) => row.id === 'suppressed')?.result.reasonCode).toBe('suppression')
    expect(results.find((row) => row.id === 'overdue_invoice')?.result.reasonCode).toBe('overdue_invoice')
    expect(evaluateJourneyGates({ personId: 'x', holdout: true }).reasonCode).toBe('holdout')
  })

  test('diffs journey nodes with human labels', () => {
    const nodes = diffJourneyDefinitions(
      { steps: [{ id: 'a', type: 'wait', params: { delayDays: 2 } }] },
      { steps: [{ id: 'a', type: 'wait', params: { delayDays: 4 } }, { id: 'b', type: 'send_email', params: {} }] },
    )
    expect(nodes.some((node) => node.change === 'changed')).toBe(true)
    expect(nodes.some((node) => node.change === 'added')).toBe(true)
  })

  test('never auto-pauses a transactional pool and masks emails', () => {
    const decision = evaluatePoolCircuit({
      poolType: 'transactional',
      circuitMode: 'alert_only',
      window: { attempts: 200, hardBounces: 40, complaints: 0 },
    })
    expect(decision.trip).toBe(true)
    if (decision.trip) expect(decision.action).toBe('alert')
    expect(transactionalAutoPauseForbidden('transactional', 'pause')).toBe(true)
    expect(evaluatePoolCircuit({ poolType: 'marketing', circuitMode: 'auto_pause', window: { attempts: 10, hardBounces: 10, complaints: 0 } }).trip).toBe(false)
    expect(maskEmail('jan@firma.pl')).toBe('j***@firma.pl')
    expect(evaluateBimi({ dnsTxt: 'v=BIMI1; l=https://x/logo.svg', svg: '<svg baseProfile="tiny-ps"></svg>' }).dnsRecord).toBe('ok')
  })

  test('scores compliance without failing optional enterprise modules', () => {
    const gates = [
      privacyGate(0, 83),
      encryptionGate({ tenantEncryptionEnabled: true, mappedPiiEntities: 21, requiredPiiEntities: 21, keyedHashReady: true }),
      { id: 'data_exit' as const, status: 'enterprise_optional' as const, summary: 'optional', summaryKey: 'marketing_automation.compliance.summary.dataExitOptional', details: {} },
      { id: 'rbac' as const, status: 'enterprise_optional' as const, summary: 'optional', summaryKey: 'marketing_automation.compliance.summary.rbacOptional', details: {} },
      { id: 'pii_retention' as const, status: 'pass' as const, summary: 'ok', summaryKey: 'marketing_automation.compliance.summary.piiPass', details: {} },
    ]
    expect(scoreCompliance(gates).badge).toBe('audit_ready')
  })
})
