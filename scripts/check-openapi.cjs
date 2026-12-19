#!/usr/bin/env node
'use strict'

/**
 * Fail-closed gate: every API route exports an Open Mercato OpenApiRouteDoc covering
 * every exported HTTP verb.
 */

const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const ROOT = path.join(__dirname, '..')
const API_ROOT = path.join(ROOT, 'src/modules/marketing_automation/api')
const HTTP = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE'])

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === '__integration__') continue
      walk(full, files)
      continue
    }
    if (entry.name === 'route.ts') files.push(full)
  }
  return files
}

function exportedMethods(sourceFile) {
  const methods = []
  const visit = (node) => {
    if (ts.isFunctionDeclaration(node) && node.name && HTTP.has(node.name.text)) {
      if (node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)) methods.push(node.name.text)
    }
    if (ts.isVariableStatement(node) && node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)) {
      for (const decl of node.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && HTTP.has(decl.name.text)) methods.push(decl.name.text)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return methods
}

function openApiInitializer(sourceFile) {
  let found = null
  const visit = (node) => {
    if (ts.isVariableStatement(node) && node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.ExportKeyword)) {
      for (const decl of node.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.name.text === 'openApi') found = decl.initializer ?? null
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(sourceFile)
  return found
}

function propertyName(prop) {
  if (!prop.name) return null
  if (ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name)) return prop.name.text
  return null
}

function objectProperty(literal, name) {
  if (!literal || !ts.isObjectLiteralExpression(literal)) return null
  for (const prop of literal.properties) {
    if ((ts.isPropertyAssignment(prop) || ts.isShorthandPropertyAssignment(prop)) && propertyName(prop) === name) {
      return ts.isPropertyAssignment(prop) ? prop.initializer : prop.name
    }
  }
  return null
}

function unwrapObject(node) {
  if (!node) return null
  if (ts.isObjectLiteralExpression(node)) return node
  if (ts.isCallExpression(node) && node.arguments[0]) return unwrapObject(node.arguments[0])
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression?.(node) || ts.isParenthesizedExpression(node)) {
    return unwrapObject(node.expression)
  }
  return null
}

function methodDoc(methodsLiteral, method) {
  const value = objectProperty(methodsLiteral, method)
  return unwrapObject(value)
}

function scanRoutes(failures, apiRoot = API_ROOT) {
  const files = walk(apiRoot)
  if (files.length === 0) failures.push('no route.ts files found')
  for (const file of files) {
    const rel = path.relative(apiRoot, file).split(path.sep).join('/')
    const source = fs.readFileSync(file, 'utf8')
    const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
    const methods = exportedMethods(sourceFile)
    const usesFactory = /\bmakeCrudRoute\s*\(/.test(source)
    const initializer = openApiInitializer(sourceFile)
    if (!initializer && !usesFactory) {
      failures.push(`${rel}: missing export const openApi`)
      continue
    }
    if (!initializer && usesFactory) continue
    const doc = unwrapObject(initializer)
    if (!doc) {
      failures.push(`${rel}: openApi is not an object literal or factory call`)
      continue
    }
    const methodsNode = unwrapObject(objectProperty(doc, 'methods'))
    if (!methodsNode) {
      failures.push(`${rel}: openApi is missing methods{} (Open Mercato OpenApiRouteDoc)`)
      continue
    }
    for (const method of methods) {
      const spec = methodDoc(methodsNode, method)
      if (!spec) {
        failures.push(`${rel}: openApi.methods is missing ${method}`)
        continue
      }
      const summary = objectProperty(spec, 'summary')
      if (!summary) failures.push(`${rel}: openApi.methods.${method} is missing summary`)
      const responses = objectProperty(spec, 'responses')
      if (!responses) failures.push(`${rel}: openApi.methods.${method} is missing responses`)
    }
  }
  return files.length
}

function main() {
  const failures = []
  const count = scanRoutes(failures)
  if (failures.length > 0) {
    console.error(`check:openapi failed (${failures.length}):`)
    for (const failure of failures) console.error(`  ${failure}`)
    process.exit(1)
  }
  console.log(`check:openapi passed (${count} routes)`)
}

if (require.main === module) main()

module.exports = { main, scanRoutes, walk }
