import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const openapi = require('../../../../scripts/check-openapi.cjs') as {
  scanRoutes: (failures: string[], apiRoot?: string) => number
}
const uiGuards = require('../../../../scripts/check-ui-guards.cjs') as {
  scanUi: (failures: string[], moduleRoot?: string) => number
}

function write(file: string, contents: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, contents)
}

describe('check:openapi positive control', () => {
  test('flags a route that exports POST without openApi.methods.POST', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-openapi-'))
    write(path.join(dir, 'broken', 'route.ts'), `
      export async function GET() { return null }
      export async function POST() { return null }
      export const openApi = { methods: { GET: { summary: 'Read', responses: [] } } }
    `)
    const failures: string[] = []
    openapi.scanRoutes(failures, dir)
    expect(failures.some((item) => item.includes('missing POST'))).toBe(true)
  })

  test('flags a route that has no openApi export', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-openapi-'))
    write(path.join(dir, 'missing', 'route.ts'), 'export async function GET() { return null }\n')
    const failures: string[] = []
    openapi.scanRoutes(failures, dir)
    expect(failures.some((item) => item.includes('missing export const openApi'))).toBe(true)
  })
})

describe('check:ui-guards positive control', () => {
  test('flags a client file that calls response.json()', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-ui-'))
    write(path.join(dir, 'components', 'Broken.tsx'), `
      'use client'
      export async function load(response: Response) {
        return response.json()
      }
    `)
    const failures: string[] = []
    uiGuards.scanUi(failures, dir)
    expect(failures.some((item) => item.includes('response.json'))).toBe(true)
  })

  test('flags a client file that imports encryption helpers', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ma-ui-'))
    write(path.join(dir, 'frontend', 'page.tsx'), `'use client'
import { findOneWithDecryption } from '@open-mercato/shared/lib/encryption/find'
export default function Page() { return findOneWithDecryption }
`)
    const failures: string[] = []
    uiGuards.scanUi(failures, dir)
    expect(failures.some((item) => item.includes('server-only'))).toBe(true)
  })
})
