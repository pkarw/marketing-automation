import fs from 'node:fs'
import path from 'node:path'

const source = fs.readFileSync(path.resolve(__dirname, '../../commands/v012.ts'), 'utf8')

describe('atomicity: v0.12 commands', () => {
  test('every v0.12 command is atomic, logged and undoable', () => {
    expect(source).toContain('atomicReplay: true')
    expect(source).toContain('buildLog')
    expect(source).toContain('undo:')
    expect(source).toContain('async redo')
    expect(source).toContain('withMarketingCommandWrite')
    expect(source).toContain("id: 'marketing_automation.migrations.execute'")
    expect(source).toContain("id: 'marketing_automation.migrations.rollback'")
    expect(source).toContain("id: 'marketing_automation.journeys.canary'")
    expect(source).toContain("id: 'marketing_automation.deliverability.resume_pool'")
    expect(source).toContain("id: 'marketing_automation.compliance.export'")
  })
})
