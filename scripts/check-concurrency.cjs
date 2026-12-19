#!/usr/bin/env node
'use strict'

/**
 * Fail-closed gate: workers and subscribers isolate EntityManager with fork(),
 * never clear an unforked root EM, never emit inside a transaction without
 * deferAfterTransactionCommit, and every advisory-lock namespace matches
 * `^[a-z][a-z0-9_]*:` (Open Mercato `withAdvisoryXactLock` rejects hyphens).
 */

const LOCK_NAMESPACE = /^[a-z][a-z0-9_]*:/
const LOCK_CALLEES = new Set(['withAdvisoryXactLock', 'withMarketingXactLock'])

const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const ROOT = path.join(__dirname, '..')
const MODULE_ROOT = path.join(ROOT, 'src/modules/marketing_automation')

const WORKER_HELPERS = new Set(['shared.ts'])
const LIB_JOB_RUNNERS = [
  'lib/subscriber-forward.ts',
  'lib/email-index-sync.ts',
  'lib/score-rule-events.ts',
]

function read(file) {
  return fs.readFileSync(file, 'utf8')
}

function listTs(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.ts') && !name.endsWith('.d.ts'))
    .map((name) => path.join(dir, name))
}

function resolvesEm(source) {
  return /resolve(?:<[^>]+>)?\(\s*['"]em['"]\s*\)/.test(source)
}

function forksEm(source) {
  return /\.fork\s*\(/.test(source)
}

function lineOf(sourceFile, node) {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
}

function checkForkFile(file, failures, { required }) {
  const source = read(file)
  const rel = path.relative(ROOT, file)
  if (required && !forksEm(source) && !source.includes('buildDispatchDeps')) {
    failures.push(`${rel}: worker/subscriber/job runner must fork its EntityManager before DB work`)
  }
  if (resolvesEm(source) && !forksEm(source) && !source.includes('buildDispatchDeps')) {
    failures.push(`${rel}: resolves root em without .fork()`)
  }
}

function checkClearAndEmit(file, failures) {
  const source = read(file)
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const rel = path.relative(ROOT, file)

  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'clear') {
      const receiver = node.expression.expression.getText(sourceFile)
      const assignedUnforked = new RegExp(
        String.raw`(?:const|let)\s+${receiver.replace('.', '\\.')}\s*=\s*[^;\n]*resolve(?:<[^>]+>)?\(\s*['"]em['"]\s*\)(?!\s*\.fork)`,
      )
      if (assignedUnforked.test(source) && !source.includes(`${receiver} =`) ) {
        failures.push(`${rel}:${lineOf(sourceFile, node)} em.clear() on an unforked root EntityManager`)
      }
      if (
        (receiver === 'em' || receiver.endsWith('.em'))
        && resolvesEm(source)
        && !forksEm(source)
      ) {
        failures.push(`${rel}:${lineOf(sourceFile, node)} em.clear() on an unforked root EntityManager`)
      }
    }

    if (
      ts.isCallExpression(node)
      && ts.isPropertyAccessExpression(node.expression)
      && node.expression.name.text === 'transactional'
      && node.arguments[0]
      && (ts.isArrowFunction(node.arguments[0]) || ts.isFunctionExpression(node.arguments[0]))
    ) {
      const body = node.arguments[0].getText(sourceFile)
      const emits = /(?:eventBus\.emit|emitMarketingAutomationEvent)\s*\(/.test(body)
      const deferred = /deferAfterTransactionCommit\s*\(/.test(body)
      if (emits && !deferred) {
        failures.push(`${rel}:${lineOf(sourceFile, node)} event emit inside em.transactional without deferAfterTransactionCommit`)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
}

function calleeName(node) {
  if (ts.isIdentifier(node.expression)) return node.expression.text
  if (ts.isPropertyAccessExpression(node.expression)) return node.expression.name.text
  return null
}

function templatePrefix(node) {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  if (ts.isTemplateExpression(node)) return node.head.text
  return null
}

function findVariableInitializer(sourceFile, name) {
  let found = null
  const visit = (node) => {
    if (found) return
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name && node.initializer) {
      found = node.initializer
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return found
}

function findFunctionReturnPrefix(sourceFile, name) {
  let found = null
  const visit = (node) => {
    if (found) return
    if ((ts.isFunctionDeclaration(node) && node.name?.text === name) || (
      ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name
    )) {
      const body = ts.isFunctionDeclaration(node)
        ? node.body
        : (node.initializer && (ts.isArrowFunction(node.initializer) || ts.isFunctionExpression(node.initializer))
          ? node.initializer.body
          : null)
      if (!body) return
      if (!ts.isBlock(body)) {
        found = templatePrefix(body)
        return
      }
      const walk = (child) => {
        if (found) return
        if (ts.isReturnStatement(child) && child.expression) {
          found = templatePrefix(child.expression)
          return
        }
        ts.forEachChild(child, walk)
      }
      walk(body)
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return found
}

function resolveLockKeyPrefix(sourceFile, node) {
  const direct = templatePrefix(node)
  if (direct != null) return direct
  if (ts.isIdentifier(node)) {
    const initializer = findVariableInitializer(sourceFile, node.text)
    if (!initializer) return null
    return resolveLockKeyPrefix(sourceFile, initializer)
  }
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
    return findFunctionReturnPrefix(sourceFile, node.expression.text)
  }
  return null
}

function checkLockNamespaces(file, failures) {
  const source = read(file)
  if (![...LOCK_CALLEES].some((name) => source.includes(name))) return
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const rel = path.relative(ROOT, file)
  // The wrapper forwards a caller-supplied key; namespaces are checked at withMarketingXactLock call sites.
  const isLockWrapper = rel.endsWith(`${path.sep}lib${path.sep}concurrency.ts`) || rel.endsWith('/lib/concurrency.ts')
  const visit = (node) => {
    if (ts.isCallExpression(node) && LOCK_CALLEES.has(calleeName(node) ?? '')) {
      if (isLockWrapper && calleeName(node) === 'withAdvisoryXactLock') {
        ts.forEachChild(node, visit)
        return
      }
      const keyArg = node.arguments[1]
      if (!keyArg) {
        failures.push(`${rel}:${lineOf(sourceFile, node)} advisory lock call is missing a key`)
      } else {
        const prefix = resolveLockKeyPrefix(sourceFile, keyArg)
        if (prefix == null) {
          failures.push(`${rel}:${lineOf(sourceFile, node)} advisory lock key must be a namespaced literal matching /^[a-z][a-z0-9_]*:/`)
        } else if (!LOCK_NAMESPACE.test(prefix)) {
          failures.push(`${rel}:${lineOf(sourceFile, node)} advisory lock namespace "${prefix}" must match /^[a-z][a-z0-9_]*:/`)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
}

function walkModule(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === '__integration__' || entry.name === 'migrations') continue
      walkModule(full, files)
      continue
    }
    if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) files.push(full)
  }
  return files
}

function main(moduleRoot = MODULE_ROOT) {
  const failures = []
  const workersDir = path.join(moduleRoot, 'workers')
  const subscribersDir = path.join(moduleRoot, 'subscribers')

  for (const file of listTs(workersDir)) {
    const base = path.basename(file)
    if (WORKER_HELPERS.has(base)) {
      const source = read(file)
      if (!forksEm(source)) failures.push(`${path.relative(ROOT, file)}: buildDispatchDeps must fork the EntityManager`)
      continue
    }
    checkForkFile(file, failures, { required: true })
  }

  for (const file of listTs(subscribersDir)) {
    checkForkFile(file, failures, { required: false })
    const source = read(file)
    const isolates = forksEm(source)
      || source.includes('forwardEventToCampaigns')
      || source.includes('syncEmailIndexFromPerson')
      || source.includes('rescoreSubjectFromEvent')
    if (!isolates) {
      failures.push(`${path.relative(ROOT, file)}: subscriber must fork em or delegate to a helper that forks`)
    }
  }

  for (const rel of LIB_JOB_RUNNERS) {
    checkForkFile(path.join(moduleRoot, rel), failures, { required: true })
  }

  for (const file of walkModule(moduleRoot)) {
    checkClearAndEmit(file, failures)
    checkLockNamespaces(file, failures)
  }

  if (failures.length > 0) {
    console.error(`check:concurrency failed (${failures.length}):`)
    for (const failure of failures) console.error(`  ${failure}`)
    process.exit(1)
  }
  console.log('check:concurrency passed')
}

if (require.main === module) main()

module.exports = { main, checkLockNamespaces, LOCK_NAMESPACE }
