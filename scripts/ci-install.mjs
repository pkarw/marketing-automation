#!/usr/bin/env node
/**
 * Install this package against Open Mercato 0.12+.
 *
 * When `@open-mercato/core@0.12.0` is on npm, this is `npm ci`. Until then it
 * installs the rest of the lockfile, builds the pinned Open Mercato main
 * commit, and unpacks those 0.12.0 packages into node_modules.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { prepareOpenMercato } from './prepare-open-mercato.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const MANIFEST = path.join(ROOT, 'package.json')

function run(command, args) {
  execFileSync(command, args, { cwd: ROOT, stdio: 'inherit' })
}

function registryHas012() {
  try {
    const found = execFileSync('npm', ['view', '@open-mercato/core@0.12.0', 'version'], {
      cwd: ROOT,
      encoding: 'utf8',
    }).trim()
    return found === '0.12.0'
  } catch {
    return false
  }
}

if (registryHas012()) {
  run('npm', ['ci'])
  process.exit(0)
}

const original = fs.readFileSync(MANIFEST, 'utf8')
const manifest = JSON.parse(original)
// The lockfile names unpublished 0.12.0 packages. Install the rest first.
const stripped = structuredClone(manifest)
for (const field of ['devDependencies', 'optionalDependencies', 'dependencies']) {
  if (!stripped[field]) continue
  for (const name of Object.keys(stripped[field])) {
    if (name.startsWith('@open-mercato/')) delete stripped[field][name]
  }
}
fs.writeFileSync(MANIFEST, `${JSON.stringify(stripped, null, 2)}\n`)
try {
  run('npm', ['install', '--ignore-scripts', '--no-package-lock'])
} finally {
  fs.writeFileSync(MANIFEST, original)
}

prepareOpenMercato({ forceBuild: true })
