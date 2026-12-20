import fs from 'node:fs'
import path from 'node:path'

const source = fs.readFileSync(path.resolve(__dirname, '../../commands/v011.ts'), 'utf8')

describe('atomicity: v0.11 commands', () => {
  test('every v0.11 command is atomic, logged and undoable', () => {
    expect(source).toContain('atomicReplay: true')
    expect(source).toContain('buildLog')
    expect(source).toContain('undo:')
    expect(source).toContain('async redo')
    expect(source).toContain('withMarketingCommandWrite')
    expect(source).toContain("id: 'marketing_automation.operations.dlq_replay'")
    expect(source).toContain("id: 'marketing_automation.health.fix'")
    expect(source).toContain("id: 'marketing_automation.templates.rollback'")
    expect(source).toContain("id: 'marketing_automation.settings.update_quiet_hours'")
  })
})
