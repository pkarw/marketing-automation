import searchConfig from '../../search'

const FORBIDDEN = [
  'marketing_static_list_members',
  'marketing_form_submissions',
  'marketing_quiz_sessions',
  'marketing_portal_messages',
  'marketing_ad_sync_connections',
  'marketing_gdpr_audit_exports',
  'marketing_inbound_requests',
  'marketing_approval_comments',
]

describe('marketing search config', () => {
  test('indexes staff-authored entities and excludes encrypted PII tables', () => {
    expect(searchConfig.entities.length).toBeGreaterThanOrEqual(8)
    const ids = searchConfig.entities.map((entity) => entity.entityId)
    expect(ids).toContain('marketing_automation:marketing_campaigns')
    for (const table of FORBIDDEN) {
      expect(ids.some((id) => id.endsWith(table))).toBe(false)
    }
    for (const entity of searchConfig.entities) {
      expect(entity.aclFeatures?.length).toBeGreaterThan(0)
      expect(entity.fieldPolicy?.excluded ?? []).not.toContain('name')
    }
    const blocks = searchConfig.entities.find((entity) => entity.entityId.endsWith('marketing_content_blocks'))
    expect(blocks?.fieldPolicy?.excluded).toContain('html')
    const hooks = searchConfig.entities.find((entity) => entity.entityId.endsWith('marketing_inbound_hooks'))
    expect(hooks?.fieldPolicy?.excluded).toEqual(expect.arrayContaining(['signing_secret']))
  })
})
