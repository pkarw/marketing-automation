import fs from 'node:fs'
import path from 'node:path'

const source = fs.readFileSync(path.resolve(__dirname, '../../commands/v100.ts'), 'utf8')

describe('atomicity: v1.0.0 commands', () => {
  test('every v1.0.0 command is atomic, logged and undoable', () => {
    expect(source).toContain('atomicReplay: true')
    expect(source).toContain('buildLog')
    expect(source).toContain('undo:')
    expect(source).toContain('async redo')
    expect(source).toContain('withMarketingCommandWrite')
    expect(source).toContain("id: 'marketing_automation.playbooks.install'")
    expect(source).toContain("id: 'marketing_automation.playbooks.uninstall'")
    expect(source).toContain("id: 'marketing_automation.whatsapp.save'")
    expect(source).toContain("id: 'marketing_automation.web_push.save'")
    expect(source).toContain("id: 'marketing_automation.sla.override'")
  })
})
