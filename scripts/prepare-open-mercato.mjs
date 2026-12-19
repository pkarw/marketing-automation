#!/usr/bin/env node
/**
 * Install Open Mercato 0.12.0 into this package's node_modules.
 *
 * `@open-mercato/*@0.12.0` is the version on open-mercato/open-mercato `main`,
 * and it is not published to npm yet. Until it is, typecheck and tests build
 * that commit and unpack the resulting packages.
 */
import { execFileSync, execSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PINNED_SHA = 'f6a30d7adb5fc999d7eb45984d89d4c7b77cce7d'
const REPO = 'https://github.com/open-mercato/open-mercato.git'
const CACHE = path.join(ROOT, '.cache', 'open-mercato')
const PACKS = path.join(ROOT, '.cache', 'om-packs')
const TOP_LEVEL = [
  'core',
  'shared',
  'ui',
  'ai-assistant',
  'events',
  'queue',
  'telemetry',
  'search',
]

function run(command, args, cwd = ROOT, env = process.env) {
  execFileSync(command, args, { cwd, env, stdio: 'inherit' })
}

function runOut(command, args, cwd = ROOT) {
  return execFileSync(command, args, { cwd, encoding: 'utf8' }).trim()
}

function registryHas(version) {
  try {
    const found = runOut('npm', ['view', `@open-mercato/core@${version}`, 'version'])
    return found === version
  } catch {
    return false
  }
}

function ensureYarn() {
  try {
    const version = runOut('yarn', ['-v'])
    if (version.startsWith('4.')) return
  } catch {
    // corepack will provide Yarn 4
  }
  run('corepack', ['enable'])
  run('corepack', ['prepare', 'yarn@4.17.1', '--activate'])
}

function ensureCheckout() {
  fs.mkdirSync(path.dirname(CACHE), { recursive: true })
  if (!fs.existsSync(path.join(CACHE, '.git'))) {
    run('git', ['clone', '--filter=blob:none', REPO, CACHE])
  }
  run('git', ['fetch', '--depth', '1', 'origin', PINNED_SHA], CACHE)
  run('git', ['checkout', '--force', PINNED_SHA], CACHE)
  const head = runOut('git', ['rev-parse', 'HEAD'], CACHE)
  if (head !== PINNED_SHA) {
    throw new Error(`Open Mercato checkout is ${head}, expected ${PINNED_SHA}`)
  }
}

function packPackage(name) {
  const dir = path.join(CACHE, 'packages', name)
  if (!fs.existsSync(path.join(dir, 'package.json'))) {
    throw new Error(`Open Mercato package ${name} is missing from ${PINNED_SHA}`)
  }
  fs.mkdirSync(PACKS, { recursive: true })
  run('npm', ['pack', '--pack-destination', PACKS], dir)
  return path.join(PACKS, `open-mercato-${name}-0.12.0.tgz`)
}

function readPackedManifest(tarball) {
  const json = execSync(`tar -xOf ${JSON.stringify(tarball)} package/package.json`, { encoding: 'utf8' })
  return JSON.parse(json)
}

function collectPackages() {
  const needed = new Set(TOP_LEVEL)
  const packed = new Map()
  let grew = true
  while (grew) {
    grew = false
    for (const name of [...needed]) {
      if (packed.has(name)) continue
      const tarball = packPackage(name)
      const manifest = readPackedManifest(tarball)
      packed.set(name, { tarball, manifest })
      for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies']) {
        for (const dep of Object.keys(manifest[field] ?? {})) {
          if (!dep.startsWith('@open-mercato/')) continue
          const short = dep.slice('@open-mercato/'.length)
          if (!needed.has(short) && fs.existsSync(path.join(CACHE, 'packages', short, 'package.json'))) {
            needed.add(short)
            grew = true
          }
        }
      }
    }
  }
  return packed
}

function rewriteWorkspaceProtocol(manifestPath) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
  let changed = false
  for (const field of ['dependencies', 'peerDependencies', 'optionalDependencies', 'devDependencies']) {
    const deps = manifest[field]
    if (!deps) continue
    for (const [name, version] of Object.entries(deps)) {
      if (typeof version === 'string' && version.startsWith('workspace:')) {
        deps[name] = '0.12.0'
        changed = true
      }
    }
  }
  if (changed) fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`)
}

function unpack(name, tarball) {
  const dest = path.join(ROOT, 'node_modules', '@open-mercato', name)
  fs.rmSync(dest, { recursive: true, force: true })
  fs.mkdirSync(dest, { recursive: true })
  run('tar', ['-xzf', tarball, '-C', dest, '--strip-components=1'])
  rewriteWorkspaceProtocol(path.join(dest, 'package.json'))
}

export function prepareOpenMercato({ forceBuild = false } = {}) {
  if (!forceBuild && registryHas('0.12.0')) {
    return { source: 'npm', version: '0.12.0' }
  }
  ensureYarn()
  ensureCheckout()
  run('yarn', ['install', '--immutable'], CACHE)
  run('yarn', ['build:packages'], CACHE)
  const packed = collectPackages()
  fs.mkdirSync(path.join(ROOT, 'node_modules', '@open-mercato'), { recursive: true })
  for (const [name, { tarball, manifest }] of packed) {
    if (manifest.version !== '0.12.0') {
      throw new Error(`${manifest.name} packed as ${manifest.version}, expected 0.12.0`)
    }
    unpack(name, tarball)
  }
  return { source: 'git', version: '0.12.0', sha: PINNED_SHA, packages: [...packed.keys()].sort() }
}

const isDirect = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isDirect) {
  const result = prepareOpenMercato({ forceBuild: process.argv.includes('--force-build') })
  console.log(JSON.stringify(result, null, 2))
}
