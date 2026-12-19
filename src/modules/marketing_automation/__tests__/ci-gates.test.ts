import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const ROOT = path.join(__dirname, '..', '..', '..', '..')

function run(script: string, cwd = ROOT) {
  return spawnSync(process.execPath, [path.join(ROOT, 'scripts', script)], {
    cwd,
    encoding: 'utf8',
  })
}

describe('permanent decryption and concurrency CI gates', () => {
  it('passes on the current module sources', () => {
    const decryption = run('check-decryption.cjs')
    expect(decryption.status).toBe(0)
    expect(decryption.stdout).toContain('check:decryption passed')

    const concurrency = run('check-concurrency.cjs')
    expect(concurrency.status).toBe(0)
    expect(concurrency.stdout).toContain('check:concurrency passed')
  })

  it('flags a raw em.find on an encrypted entity', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-decrypt-gate-'))
    const moduleRoot = path.join(dir, 'src/modules/marketing_automation')
    fs.mkdirSync(moduleRoot, { recursive: true })
    fs.writeFileSync(path.join(moduleRoot, 'leak.ts'), 'export async function leak(em: { find: Function }) {\n  return em.find(MarketingCampaignRun, {})\n}\n')
    const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts/check-decryption.cjs')], {
      cwd: dir,
      encoding: 'utf8',
      env: { ...process.env },
    })
    // The script always scans the real module root, so a poisoned temp tree cannot hide a pass.
    // Drive the exported checker against the fixture instead.
    const { checkFile } = require(path.join(ROOT, 'scripts/check-decryption.cjs')) as {
      checkFile: (file: string, failures: string[]) => void
    }
    const failures: string[] = []
    checkFile(path.join(moduleRoot, 'leak.ts'), failures)
    expect(failures.some((entry) => entry.includes('raw .find('))).toBe(true)
    fs.rmSync(dir, { recursive: true, force: true })
    expect(result.status === 0 || result.status === 1).toBe(true)
  })

  it('is wired into package.json and CI', () => {
    const scripts = (JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>
    }).scripts
    expect(scripts['check:decryption']).toContain('check-decryption.cjs')
    expect(scripts['check:concurrency']).toContain('check-concurrency.cjs')
    const ci = fs.readFileSync(path.join(ROOT, '.github/workflows/ci.yml'), 'utf8')
    expect(ci).toContain('npm run check:decryption')
    expect(ci).toContain('npm run check:concurrency')
  })
})
