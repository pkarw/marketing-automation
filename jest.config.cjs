/** @type {import('jest').Config} */

// Pin the suite's timezone in the main process, before workers fork. Assigning TZ
// inside a test file never reaches V8's timezone cache.
process.env.TZ ||= 'America/New_York'
process.env.JWT_SECRET ||= 'test-secret'
process.env.DATABASE_URL ||= 'postgres://user:pass@localhost:5432/mercato_test'
process.env.TENANT_DATA_ENCRYPTION_FALLBACK_KEY ||= 'jest-tenant-data-encryption-test-key-not-for-production'

module.exports = {
  testEnvironment: 'node',
  watchman: false,
  maxWorkers: 2,
  workerIdleMemoryLimit: '512MB',
  testTimeout: 30000,
  rootDir: '.',
  cacheDirectory: '<rootDir>/node_modules/.cache/jest',
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
  // Source and jest.mock() ids use ESM .js specifiers that resolve to .ts files.
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
  },
  transform: {
    '^.+\\.(t|j)sx?$|^.+\\.mjs$': [
      '<rootDir>/scripts/jest-transformer.cjs',
      {
        diagnostics: false,
        tsconfig: {
          jsx: 'react-jsx',
          rootDir: '.',
          esModuleInterop: true,
          allowJs: true,
          experimentalDecorators: true,
          emitDecoratorMetadata: true,
          useDefineForClassFields: false,
          target: 'ES2022',
          module: 'commonjs',
          isolatedModules: true,
          strict: false,
          skipLibCheck: true,
          ignoreDeprecations: '6.0',
        },
      },
    ],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(sanitize-html|htmlparser2|domhandler|domutils|css-what|dom-serializer|domelementtype|entities|@mikro-orm|kysely|@open-mercato)/)',
  ],
  testMatch: ['<rootDir>/src/**/__tests__/**/*.test.ts'],
  setupFiles: ['<rootDir>/jest.setup.cjs'],
}
