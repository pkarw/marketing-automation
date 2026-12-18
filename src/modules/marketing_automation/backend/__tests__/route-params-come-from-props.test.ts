import fs from 'node:fs'
import path from 'node:path'

/**
 * Open Mercato serves backend pages through `/backend/[...slug]`.
 *
 * `useParams().id` is undefined there. The id arrives as the `params` prop, the same way the
 * campaign editor already reads it.
 */
const BACKEND = path.resolve(__dirname, '..')

function pages(dir: string): string[] {
  return fs.readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry)
    if (entry === '__tests__') return []
    if (fs.statSync(full).isDirectory()) return pages(full)
    return entry === 'page.tsx' ? [full] : []
  })
}

describe('dynamic backend pages', () => {
  const dynamic = pages(BACKEND).filter((file) => file.includes(`${path.sep}[id]${path.sep}`))

  it('finds the id routes', () => {
    expect(dynamic.length).toBeGreaterThanOrEqual(4)
  })

  it('reads id from the params prop, not from useParams', () => {
    const offenders = dynamic
      .filter((file) => fs.readFileSync(file, 'utf8').includes('useParams'))
      .map((file) => path.relative(BACKEND, file))
    expect(offenders).toEqual([])
  })
})
