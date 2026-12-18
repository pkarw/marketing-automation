import type { EntityManager } from '@mikro-orm/postgresql'
import {
  CONSENT_POLICY_VERSION,
  resolveConsentPolicy,
  type ConsentConfigService,
} from '../consent-policy'

const scope = { tenantId: 't1', organizationId: 'o1' }

function harness(options: { stored?: unknown; version?: unknown; legacy?: unknown; footprint?: boolean; configHit?: boolean }) {
  const writes: Array<{ name: string; value: unknown }> = []
  const service: ConsentConfigService = {
    async getValue(_moduleId, name) {
      if (name === 'unrecordedConsentAllowsSending') return options.stored ?? null
      if (name === 'consentPolicyVersion') return options.version ?? null
      if (name === 'consentPolicyLegacyDefault') return options.legacy ?? null
      return options.configHit ? 'saved' : null
    },
    async setValue(_moduleId, name, value) {
      writes.push({ name, value })
    },
  }
  const em = {
    count: async () => (options.footprint ? 1 : 0),
  } as unknown as EntityManager
  return { service, em, writes }
}

describe('resolveConsentPolicy', () => {
  test('a tenant with nothing stored yet is a new install and starts strict', async () => {
    const { service, em, writes } = harness({})
    const policy = await resolveConsentPolicy(service, em, scope)
    expect(policy).toEqual({ unrecordedConsentAllowsSending: false, legacyUpgrade: false })
    expect(writes).toEqual(expect.arrayContaining([
      { name: 'unrecordedConsentAllowsSending', value: false },
      { name: 'consentPolicyVersion', value: CONSENT_POLICY_VERSION },
    ]))
  })

  test('an existing tenant keeps the permissive default and is marked as an upgrade', async () => {
    const { service, em } = harness({ footprint: true })
    await expect(resolveConsentPolicy(service, em, scope)).resolves.toEqual({
      unrecordedConsentAllowsSending: true,
      legacyUpgrade: true,
    })
  })

  test('a previously saved setting is returned as-is and is not re-detected', async () => {
    const { service, em, writes } = harness({
      stored: false,
      version: CONSENT_POLICY_VERSION,
      legacy: false,
      footprint: true,
    })
    await expect(resolveConsentPolicy(service, em, scope)).resolves.toEqual({
      unrecordedConsentAllowsSending: false,
      legacyUpgrade: false,
    })
    expect(writes).toEqual([])
  })

  test('a saved permissive value only banners when the upgrade flag is still set', async () => {
    const { service, em } = harness({ stored: true, version: CONSENT_POLICY_VERSION, legacy: true })
    await expect(resolveConsentPolicy(service, em, scope)).resolves.toMatchObject({ legacyUpgrade: true })
    const chosen = harness({ stored: true, version: CONSENT_POLICY_VERSION, legacy: false })
    await expect(resolveConsentPolicy(chosen.service, chosen.em, scope)).resolves.toMatchObject({ legacyUpgrade: false })
  })
})
