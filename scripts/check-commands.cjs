#!/usr/bin/env node
'use strict'

/**
 * Fail-closed gate: mutating API routes go through CommandBus, every registered
 * command implements atomicReplay/buildLog/undo, and AI tools do not persist directly.
 *
 * Allowlists are explicit and audited:
 * - READ_ONLY_POST: POST handlers that compute/preview/validate and perform zero DB writes
 * - PUBLIC_INGEST: unauthenticated ingest, tracking, unsubscribe, ESP webhooks, public quiz
 *   submit, and customer portal endpoints where staff ActionLog does not apply
 */

const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const ROOT = path.join(__dirname, '..')
const MODULE_ROOT = path.join(ROOT, 'src/modules/marketing_automation')
const API_ROOT = path.join(MODULE_ROOT, 'api')
const COMMANDS_ROOT = path.join(MODULE_ROOT, 'commands')
const AI_TOOLS_ROOT = path.join(MODULE_ROOT, 'ai-tools')

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

/** Read-only POST preview/compute/validate/dry-run endpoints. Zero DB writes. */
const READ_ONLY_POST_ALLOWLIST = new Set([
  'audience-estimate/route.ts',
  'campaigns/[id]/audience-estimate/route.ts',
  'campaigns/[id]/draft-copy/route.ts',
  'campaigns/[id]/explain/route.ts',
  'campaigns/[id]/preview/route.ts',
  'campaigns/[id]/render/route.ts',
  'campaigns/[id]/test-dispatch/route.ts',
  'emails/preview/route.ts',
  'erp/preview/route.ts',
  'preflight/check/route.ts',
  'quizzes/[id]/preview-recommendations/route.ts',
  'demand/check-availability/route.ts',
  'settings/quiet-hours/simulate/route.ts',
  'migrations/test-connection/route.ts',
  'journeys/[id]/versions/simulate-personas/route.ts',
  'playbooks/validate/route.ts',
  'developers/webhooks/dry-run/route.ts',
])

/** Public ingest / tracking / unsubscribe / ESP / public quiz / customer portal. */
const PUBLIC_INGEST_ALLOWLIST = new Set([
  'portal/loyalty/redeem/route.ts',
  'portal/preferences/route.ts',
  'portal/messages/[id]/event/route.ts',
  'unsubscribe/route.ts',
  'watches/back-in-stock/route.ts',
  'public/quizzes/[slug]/complete/route.ts',
  'public/forms/[slug]/submit/route.ts',
  'inbound/route.ts',
  'connectors/inbound/route.ts',
  'survey/route.ts',
  'webhooks/esp/[provider]/route.ts',
  'webhooks/whatsapp/route.ts',
  'portal/web-push/subscribe/route.ts',
])

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === '__integration__') continue
      walk(full, files)
      continue
    }
    if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) files.push(full)
  }
  return files
}

function relApi(file) {
  return path.relative(API_ROOT, file).split(path.sep).join('/')
}

function exportedMutatingMethods(sourceFile) {
  const methods = []
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name && MUTATING.has(node.name.text)) {
      const exported = node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)
      if (exported) methods.push(node.name.text)
    }
    if (ts.isVariableStatement(node) && node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)) {
      for (const decl of node.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && MUTATING.has(decl.name.text)) methods.push(decl.name.text)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return methods
}

function usesCommandBus(source) {
  return /commandBus\.execute|executeMarketingCommand|makeCrudRoute/.test(source)
}

function commandObjects(sourceFile) {
  const commands = []
  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'registerCommand') {
      const arg = node.arguments[0]
      if (arg && ts.isIdentifier(arg)) commands.push({ name: arg.text, node: arg })
      if (arg && ts.isObjectLiteralExpression(arg)) commands.push({ name: '<inline>', node: arg, literal: arg })
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return commands
}

function objectLiteralFor(sourceFile, name) {
  let found = null
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === name && node.initializer) {
      if (ts.isObjectLiteralExpression(node.initializer)) found = node.initializer
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return found
}

function hasProperty(literal, name) {
  return literal.properties.some((prop) => {
    if (ts.isPropertyAssignment(prop) || ts.isMethodDeclaration(prop) || ts.isShorthandPropertyAssignment(prop)) {
      const key = prop.name
      return key && ((ts.isIdentifier(key) && key.text === name) || (ts.isStringLiteral(key) && key.text === name))
    }
    return false
  })
}

function atomicReplayTrue(literal) {
  return literal.properties.some((prop) => {
    if (!ts.isPropertyAssignment(prop)) return false
    const key = prop.name
    const named = key && ((ts.isIdentifier(key) && key.text === 'atomicReplay') || (ts.isStringLiteral(key) && key.text === 'atomicReplay'))
    return named && prop.initializer.kind === ts.SyntaxKind.TrueKeyword
  })
}

function scanRoutes(failures, apiRoot = API_ROOT) {
  for (const file of walk(apiRoot).filter((item) => item.endsWith(`${path.sep}route.ts`) || item.endsWith('/route.ts'))) {
    const source = fs.readFileSync(file, 'utf8')
    const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const methods = exportedMutatingMethods(sourceFile)
    if (methods.length === 0) continue
    const rel = path.relative(apiRoot, file).split(path.sep).join('/')
    if (READ_ONLY_POST_ALLOWLIST.has(rel) || PUBLIC_INGEST_ALLOWLIST.has(rel)) continue
    if (!usesCommandBus(source)) {
      failures.push(`${rel}: mutating route (${methods.join(',')}) neither executes CommandBus nor is allowlisted`)
    }
  }
}

function scanCommands(failures, commandsRoot = COMMANDS_ROOT) {
  for (const file of walk(commandsRoot)) {
    const base = path.basename(file)
    if (base === 'index.ts' || base === 'shared.ts') continue
    const source = fs.readFileSync(file, 'utf8')
    const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    for (const command of commandObjects(sourceFile)) {
      const literal = command.literal ?? objectLiteralFor(sourceFile, command.name)
      const rel = path.relative(ROOT, file)
      if (!literal) {
        failures.push(`${rel}: registerCommand(${command.name}) is not a local object literal`)
        continue
      }
      if (!atomicReplayTrue(literal)) failures.push(`${rel}: ${command.name} is missing atomicReplay: true`)
      if (!hasProperty(literal, 'buildLog')) failures.push(`${rel}: ${command.name} is missing buildLog`)
      if (!hasProperty(literal, 'undo')) failures.push(`${rel}: ${command.name} is missing undo`)
    }
  }
}

function scanAiTools(failures, aiRoot = AI_TOOLS_ROOT) {
  for (const file of walk(aiRoot)) {
    const source = fs.readFileSync(file, 'utf8')
    const rel = path.relative(ROOT, file)
    if (/\bem\.(persist|flush|remove)\s*\(/.test(source)) {
      failures.push(`${rel}: AI tool mutates through em.persist/flush/remove instead of commandBus.execute`)
    }
  }
}

function main() {
  const failures = []
  scanRoutes(failures)
  scanCommands(failures)
  scanAiTools(failures)
  if (failures.length > 0) {
    console.error(`check:commands failed (${failures.length}):`)
    for (const failure of failures) console.error(`  ${failure}`)
    process.exit(1)
  }
  console.log('check:commands passed')
}

if (require.main === module) main()

module.exports = {
  main,
  scanRoutes,
  scanCommands,
  scanAiTools,
  READ_ONLY_POST_ALLOWLIST,
  PUBLIC_INGEST_ALLOWLIST,
}
