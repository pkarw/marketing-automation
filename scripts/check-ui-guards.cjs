#!/usr/bin/env node
'use strict'

/**
 * Fail-closed gate: client UI fetch flows parse JSON through readJsonSafe/apiCall,
 * and no 'use client' file imports server-only encryption or email-lookup modules.
 */

const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const ROOT = path.join(__dirname, '..')
const MODULE_ROOT = path.join(ROOT, 'src/modules/marketing_automation')
const UI_ROOTS = ['frontend', 'backend', 'widgets', 'components']
const RAW_JSON = /\b(?:res|response|resp)\.json\s*\(/
const FORBIDDEN_IMPORT = /email-lookup|@open-mercato\/shared\/lib\/encryption/

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === '__integration__') continue
      walk(full, files)
      continue
    }
    if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) files.push(full)
  }
  return files
}

function isClientFile(file, source, moduleRoot = MODULE_ROOT) {
  const rel = path.relative(moduleRoot, file)
  const directive = source.startsWith("'use client'") || source.startsWith('"use client"')
  const clientTree = UI_ROOTS.some((root) => rel.startsWith(`${root}${path.sep}`))
    || rel.endsWith('.client.ts')
    || rel.endsWith('.client.tsx')
  return directive || clientTree
}

function importSpecifiers(sourceFile) {
  const specs = []
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      specs.push(node.moduleSpecifier.text)
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return specs
}

function scanUi(failures, moduleRoot = MODULE_ROOT) {
  const files = UI_ROOTS.flatMap((root) => walk(path.join(moduleRoot, root)))
  if (files.length === 0) failures.push('no UI files found')
  for (const file of files) {
    const rel = path.relative(moduleRoot, file).split(path.sep).join('/')
    const source = fs.readFileSync(file, 'utf8')
    const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    if (RAW_JSON.test(source)) {
      failures.push(`${rel}: unguarded res.json()/response.json() in a UI fetch flow`)
    }
    if (isClientFile(file, source, moduleRoot)) {
      for (const spec of importSpecifiers(sourceFile)) {
        if (FORBIDDEN_IMPORT.test(spec)) {
          failures.push(`${rel}: client file imports server-only module ${spec}`)
        }
      }
    }
  }
  return files.length
}

function main() {
  const failures = []
  const count = scanUi(failures)
  if (failures.length > 0) {
    console.error(`check:ui-guards failed (${failures.length}):`)
    for (const failure of failures) console.error(`  ${failure}`)
    process.exit(1)
  }
  console.log(`check:ui-guards passed (${count} UI files)`)
}

if (require.main === module) main()

module.exports = { main, scanUi, walk }
