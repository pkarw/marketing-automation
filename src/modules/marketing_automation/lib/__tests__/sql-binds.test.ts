import fs from 'node:fs'
import path from 'node:path'
import { sqlIn } from '../sql-in'

const SRC = path.resolve(__dirname, '..', '..')

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry)
    if (entry === 'node_modules' || entry === '__tests__' || entry === 'dist') return []
    if (fs.statSync(full).isDirectory()) return sourceFiles(full)
    return /\.tsx?$/.test(entry) ? [full] : []
  })
}

describe('raw SQL binds', () => {
  it('expands an id list into one placeholder per value and skips an empty list', () => {
    expect(sqlIn('campaign_id', [])).toEqual({ clause: 'false', params: [] })
    expect(sqlIn('campaign_id', ['a', 'b'])).toEqual({
      clause: 'campaign_id in (?, ?)',
      params: ['a', 'b'],
    })
  })

  it('does not use the jsonb existence operator or any(?::array) binds', () => {
    const offenders: string[] = []
    for (const file of sourceFiles(SRC)) {
      const source = fs.readFileSync(file, 'utf8')
      if (/definition \? 'exit'/.test(source) || /any\(\?::/.test(source)) {
        offenders.push(path.relative(SRC, file))
      }
    }
    expect(offenders).toEqual([])
  })
})
