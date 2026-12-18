import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The two quality configs are reachable from a script, and point at a GLOB.
 *
 * `knip.json` and `.dependency-cruiser.cjs` live at the repository root. A config nobody can invoke reads
 * like a gate and is a file. This package is the repository, so the scripts run here — they do not `cd`
 * up into a monorepo that no longer contains them.
 *
 * The glob matters more than the wiring. Pointed at a directory, or at the old
 * `packages/marketing-automation/src` path, dependency-cruiser collects zero modules and reports
 * "no dependency violations found (0 modules)" — and exits 0. That is a gate that passes over nothing.
 */
const PACKAGE_ROOT = join(__dirname, '..', '..', '..', '..')
const scripts = (JSON.parse(readFileSync(join(PACKAGE_ROOT, 'package.json'), 'utf8')) as {
  scripts?: Record<string, string>
}).scripts ?? {}

describe('the quality configs', () => {
  it('are both runnable through a script', () => {
    expect(scripts['check:boundaries']).toContain('.dependency-cruiser.cjs')
    expect(scripts['check:unused']).toContain('knip.json')
    // One command for both, so a contributor does not have to know there are two.
    expect(scripts['check:quality']).toContain('check:boundaries')
    expect(scripts['check:quality']).toContain('check:unused')
  })

  it('cruise a glob, never a directory', () => {
    const command = scripts['check:boundaries'] ?? ''
    expect(command).toContain('src/**/*.ts')
    // A bare directory argument is the zero-module trap.
    expect(/\bpackages\/marketing-automation\/src(?!\/\*)/.test(command)).toBe(false)
  })

  it('run from the repository root, because the configs use repo-relative paths', () => {
    // This package is the repository. `cd ../..` was the monorepo workaround (the workspace lived at
    // packages/marketing-automation and the cruiser config talked about the repo root). From here that
    // cd leaves the repo, the config path misses, and the command exits 0 having checked nothing.
    for (const key of ['check:boundaries', 'check:unused']) {
      expect(scripts[key]).not.toMatch(/\bcd\s+/)
      expect(scripts[key]).not.toContain('packages/marketing-automation')
    }
  })

  it('pin the tool versions, and add neither to the lockfile', () => {
    /**
     * Through `npx --yes` with a pinned major. The configs are useful to a contributor without adding two
     * more packages to the install that CI runs on every pull request.
     */
    expect(scripts['check:boundaries']).toContain('npx --yes dependency-cruiser@16')
    expect(scripts['check:unused']).toContain('npx --yes knip@5')
    const manifest = JSON.parse(readFileSync(join(PACKAGE_ROOT, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
    }
    for (const tool of ['knip', 'dependency-cruiser']) {
      expect(Object.keys(manifest.dependencies ?? {})).not.toContain(tool)
      expect(Object.keys(manifest.devDependencies ?? {})).not.toContain(tool)
    }
  })
})
