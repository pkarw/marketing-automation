'use strict'

// Jest runs the suite as CommonJS. MikroORM 7 and the published @open-mercato
// packages are ESM and call import.meta at load time, which Node rejects once
// ts-jest has emitted CommonJS. Rewrite those accesses, then delegate to ts-jest.
// TypeScript stays on 6.0.3 because build.cjs needs the JavaScript compiler API.

const { TsJestTransformer } = require('ts-jest')

const IMPORT_META_RESOLVE_RE = /import\.meta\.resolve\(/g
const IMPORT_META_URL_RE = /import\.meta\.url/g
const IMPORT_META_DIRNAME_RE = /import\.meta\.dirname/g
const IMPORT_META_FILENAME_RE = /import\.meta\.filename/g
const BARE_IMPORT_META_RE = /import\.meta\b/g

function sanitize(code) {
  if (typeof code !== 'string' || !code.includes('import.meta')) return code
  return code
    .replace(IMPORT_META_RESOLVE_RE, 'require.resolve(')
    .replace(IMPORT_META_URL_RE, '(typeof __filename !== "undefined" ? require("url").pathToFileURL(__filename).href : "")')
    .replace(IMPORT_META_DIRNAME_RE, '(typeof __dirname !== "undefined" ? __dirname : "")')
    .replace(IMPORT_META_FILENAME_RE, '(typeof __filename !== "undefined" ? __filename : "")')
    .replace(BARE_IMPORT_META_RE, '({})')
}

class SanitizingTsJestTransformer extends TsJestTransformer {
  process(sourceText, sourcePath, options) {
    return super.process(sanitize(sourceText), sourcePath, options)
  }
  processAsync(sourceText, sourcePath, options) {
    return super.processAsync(sanitize(sourceText), sourcePath, options)
  }
  getCacheKey(sourceText, sourcePath, options) {
    const base = super.getCacheKey(sourceText, sourcePath, options)
    return `${base}::im-v1`
  }
}

function createTransformer(config) {
  return new SanitizingTsJestTransformer(config)
}

module.exports = { createTransformer }
