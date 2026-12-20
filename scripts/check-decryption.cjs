#!/usr/bin/env node
'use strict'

/**
 * Fail-closed gate: zero raw EntityManager finds, and zero native writes on encrypted entities.
 */

const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const ROOT = path.join(__dirname, '..')
const MODULE_ROOT = path.join(ROOT, 'src/modules/marketing_automation')
const SKIP_DIRS = new Set(['__tests__', '__integration__', 'migrations', 'node_modules'])
const ORM_FIND = new Set(['find', 'findOne', 'findOneOrFail', 'findAndCount'])
const NATIVE_WRITE = new Set(['nativeUpdate', 'nativeDelete'])

const MODULE_ENCRYPTED = new Set([
  'MarketingSurveyPrompt',
  'MarketingCampaignRun',
  'MarketingInboundRequest',
  'MarketingStaticListMember',
  'MarketingFormSubmission',
  'MarketingDoiToken',
  'MarketingDispatchDeadLetter',
  'MarketingPortalMessage',
  'MarketingApprovalComment',
  'MarketingSalesReplyPause',
  'MarketingQuizSession',
  'MarketingLoyaltyLedger',
  'MarketingGdprAuditExport',
  'MarketingAdSyncConnection',
  'MarketingChannelProviderConfig',
  'MarketingEcosystemConnectorConfig',
  'MarketingAnalyticsUtmConfig',
  'MarketingEcosystemDelivery',
  'MarketingEspWebhookLog',
  'MarketingMigrationItem',
  'MarketingShadowRunEntry',
  'MarketingPushSubscription',
])

const HOST_ENCRYPTED = new Set([
  'CustomerEntity',
  'CustomerPersonProfile',
  'CustomerCompanyProfile',
  'CustomerDeal',
  'CustomerActivity',
  'CustomerGroup',
  'CustomerGroupMembership',
  'SalesOrder',
  'SalesQuote',
  'SalesInvoice',
  'SalesShipment',
  'User',
  'Tenant',
  'Organization',
])

const ENCRYPTED = new Set([...MODULE_ENCRYPTED, ...HOST_ENCRYPTED])

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(full, files)
      continue
    }
    if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) files.push(full)
  }
  return files
}

function isFunctionLikeArg(node) {
  return ts.isArrowFunction(node) || ts.isFunctionExpression(node)
}

function entityName(node) {
  if (!node) return null
  if (ts.isIdentifier(node)) return node.text
  if (ts.isPropertyAccessExpression(node)) return node.name.text
  return null
}

function lineOf(sourceFile, node) {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1
}

function nearbyExempt(source, node, sourceFile) {
  const start = node.getFullStart()
  const window = source.slice(Math.max(0, start - 240), node.getStart(sourceFile))
  return window.includes('om-decryption-exempt')
}

function checkFile(file, failures) {
  const source = fs.readFileSync(file, 'utf8')
  const sourceFile = ts.createSourceFile(
    file,
    source,
    ts.ScriptTarget.Latest,
    true,
    file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  )
  const rel = path.relative(ROOT, file)

  const visit = (node) => {
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression)) {
      const method = node.expression.name.text
      if (ORM_FIND.has(method) && node.arguments.length > 0 && !isFunctionLikeArg(node.arguments[0])) {
        const first = node.arguments[0]
        const looksOrm = ts.isIdentifier(first) || ts.isPropertyAccessExpression(first) || ts.isStringLiteral(first)
        if (method !== 'find' || looksOrm) {
          failures.push(`${rel}:${lineOf(sourceFile, node)} raw .${method}( — use findWithDecryption / findOneWithDecryption / findAndCountWithDecryption`)
        }
      }
      if (NATIVE_WRITE.has(method) && node.arguments.length > 0) {
        const name = entityName(node.arguments[0])
        if (!name || ENCRYPTED.has(name)) {
          failures.push(`${rel}:${lineOf(sourceFile, node)} .${method}( on encrypted or unknown entity ${name ?? '<dynamic>'}`)
        } else if (!nearbyExempt(source, node, sourceFile)) {
          failures.push(`${rel}:${lineOf(sourceFile, node)} .${method}(${name}) missing om-decryption-exempt allowlist comment`)
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
}

function main(moduleRoot = MODULE_ROOT) {
  const failures = []
  for (const file of walk(moduleRoot)) checkFile(file, failures)
  if (failures.length > 0) {
    console.error(`check:decryption failed (${failures.length}):`)
    for (const failure of failures) console.error(`  ${failure}`)
    process.exit(1)
  }
  console.log('check:decryption passed')
}

if (require.main === module) main()

module.exports = { main, checkFile, ENCRYPTED }
