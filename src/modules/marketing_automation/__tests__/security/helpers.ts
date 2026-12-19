import fs from 'node:fs'
import path from 'node:path'

export function loyaltySourceHasOrgScope(): boolean {
  const source = fs.readFileSync(path.resolve(__dirname, '../../lib/loyalty.ts'), 'utf8')
  return source.includes('organizationId: scope.organizationId')
    && source.includes('tenantId: scope.tenantId')
}
