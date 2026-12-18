process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret'
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://user:pass@localhost:5432/mercato_test'
process.env.TENANT_DATA_ENCRYPTION_FALLBACK_KEY =
  process.env.TENANT_DATA_ENCRYPTION_FALLBACK_KEY || 'jest-tenant-data-encryption-test-key-not-for-production'
