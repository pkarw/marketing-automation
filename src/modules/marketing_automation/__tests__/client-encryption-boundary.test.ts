import fs from 'node:fs'
import path from 'node:path'

const MODULE_ROOT = path.join(__dirname, '..')
const FORBIDDEN = /email-lookup|@open-mercato\/shared\/lib\/encryption/

function walk(dir: string, files: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === '__integration__') continue
      walk(full, files)
      continue
    }
    if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
  }
  return files
}

function isClientFile(file: string, source: string): boolean {
  const rel = path.relative(MODULE_ROOT, file)
  const clientDirective = source.startsWith("'use client'") || source.startsWith('"use client"')
  const clientTree = rel.startsWith(`backend${path.sep}`)
    || rel.startsWith(`components${path.sep}`)
    || rel.startsWith(`widgets${path.sep}`)
    || rel.startsWith(`frontend${path.sep}`)
    || rel.endsWith('.client.ts')
    || rel.endsWith('.client.tsx')
  return clientDirective || (clientTree && /\.(tsx)$/.test(file) && !rel.endsWith('.meta.ts'))
}

function resolveImport(fromFile: string, specifier: string): string | null {
  if (!specifier.startsWith('.')) return null
  const base = path.resolve(path.dirname(fromFile), specifier.replace(/\.js$/, ''))
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, 'index.ts')]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
  }
  return null
}

function collectTransitive(entry: string, seen = new Set<string>()): string[] {
  if (seen.has(entry)) return []
  seen.add(entry)
  const source = fs.readFileSync(entry, 'utf8')
  const hits: string[] = []
  const imports = [...source.matchAll(/^(?:import|export)(?!\s+type\b)[\s\S]*?from ['"]([^'"]+)['"]/gm)].map((match) => match[1])
  for (const specifier of imports) {
    if (FORBIDDEN.test(specifier)) hits.push(`${path.relative(MODULE_ROOT, entry)} -> ${specifier}`)
    const resolved = resolveImport(entry, specifier)
    if (resolved) hits.push(...collectTransitive(resolved, seen))
  }
  return hits
}

describe('client UI encryption boundary', () => {
  it('flags a positive-control client import of email-lookup', () => {
    const poisoned = "import { marketingEmailLookupHash } from '../lib/email-lookup'\n"
    expect(FORBIDDEN.test(poisoned)).toBe(true)
  })

  it('keeps every client UI file free of email-lookup and encryption helpers', () => {
    const offenders: string[] = []
    for (const file of walk(MODULE_ROOT)) {
      const source = fs.readFileSync(file, 'utf8')
      if (!isClientFile(file, source)) continue
      offenders.push(...collectTransitive(file))
    }
    expect(offenders).toEqual([])
  })
})
