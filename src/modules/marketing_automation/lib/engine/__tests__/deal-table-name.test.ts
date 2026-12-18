import fs from 'node:fs'
import path from 'node:path'

const moduleRoot = path.resolve(__dirname, '..', '..', '..')

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry)
    if (entry === 'node_modules' || entry === 'dist' || entry === 'types' || entry === '__tests__') return []
    if (fs.statSync(full).isDirectory()) return sourceFiles(full)
    return full.endsWith('.ts') || full.endsWith('.tsx') ? [full] : []
  })
}

describe('deal person links use the core table name', () => {
  const sources = sourceFiles(moduleRoot).map((file) => fs.readFileSync(file, 'utf8'))

  it('names customer_deal_people and never the old customer_deal_person_links spelling', () => {
    const joined = sources.join('\n')
    expect(joined).toContain("export const CUSTOMER_DEAL_PEOPLE = 'customer_deal_people'")
    expect(joined).not.toContain('customer_deal_person' + '_links')
  })

  it('reads the primary person from customer_deal_people', () => {
    const reader = fs.readFileSync(path.join(moduleRoot, 'lib/crm/deal-read.ts'), 'utf8')
    expect(reader).toContain('${CUSTOMER_DEAL_PEOPLE}')
    expect(reader).toContain('l.is_primary = true')
    expect(reader).toContain('${CUSTOMER_DEALS}')
    expect(reader).toContain('${CUSTOMER_DEAL_COMPANIES}')
    expect(reader).toContain('${CUSTOMER_PERSON_COMPANY_LINKS}')
  })
})
