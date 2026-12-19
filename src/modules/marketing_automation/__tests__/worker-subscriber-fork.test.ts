import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.join(__dirname, '..')

function read(rel: string): string {
  return fs.readFileSync(path.join(MODULE_ROOT, rel), 'utf8')
}

describe('worker and subscriber EntityManager isolation', () => {
  it('forks the shared dispatch EntityManager instead of mutating the container root', () => {
    const source = read('workers/shared.ts')
    expect(source).toContain(".fork()")
    expect(source).not.toMatch(/em:\s*ctx\.resolve<EntityManager>\('em'\)\s*,/)
  })

  it('forks every worker that resolves em directly', () => {
    for (const file of ['workers/score-rules.ts', 'workers/segment-action.ts']) {
      const source = read(file)
      expect(source).toMatch(/\.fork\(/)
    }
    for (const file of ['workers/dispatch.ts', 'workers/resume.ts', 'workers/sweep.ts']) {
      expect(read(file)).toContain('buildDispatchDeps')
    }
  })

  it('never clears the shared root EntityManager in the sweep worker', () => {
    const sweep = read('workers/sweep.ts')
    expect(sweep).toContain('buildDispatchDeps')
    expect(read('workers/shared.ts')).toContain('.fork()')
    expect(sweep).toContain('.clear()')
  })

  it('forks subscriber helpers and every subscriber that resolves em', () => {
    expect(read('lib/subscriber-forward.ts')).toContain('.fork()')
    expect(read('lib/email-index-sync.ts')).toContain('.fork()')
    expect(read('lib/score-rule-events.ts')).toContain('.fork()')

    const dir = path.join(MODULE_ROOT, 'subscribers')
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.ts'))) {
      const source = fs.readFileSync(path.join(dir, file), 'utf8')
      if (/resolve(?:<[^>]+>)?\(\s*['"]em['"]\s*\)/.test(source)) {
        expect(source).toMatch(/\.fork\(/)
      } else {
        expect(
          source.includes('forwardEventToCampaigns')
          || source.includes('syncEmailIndexFromPerson')
          || source.includes('rescoreSubjectFromEvent'),
        ).toBe(true)
      }
    }
  })
})
