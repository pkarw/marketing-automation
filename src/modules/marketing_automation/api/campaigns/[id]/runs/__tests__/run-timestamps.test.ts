import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { toIso } from '../../../../../lib/iso-timestamp'

const route = readFileSync(join(__dirname, '..', 'route.ts'), 'utf8')

describe('campaign runs timestamps from raw SQL', () => {
  test('the route formats execute() timestamps with toIso instead of Date methods', () => {
    expect(route).toContain('toIso(run.startedAt)')
    expect(route).toContain('toIso(run.resumeAt)')
    expect(route).toContain('toIso(run.completedAt)')
    expect(route).not.toContain('startedAt.toISOString()')
  })

  test('a string timestamp from em.execute becomes ISO and does not throw', () => {
    const row = {
      startedAt: '2026-09-28 12:00:00+00',
      resumeAt: null as string | null,
      completedAt: '2026-09-28T13:00:00.000Z',
    }
    expect(toIso(row.startedAt)).toBe('2026-09-28T12:00:00.000Z')
    expect(toIso(row.resumeAt)).toBeNull()
    expect(toIso(row.completedAt)).toBe('2026-09-28T13:00:00.000Z')
  })
})
