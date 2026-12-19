import { parseCsv } from '../csv'

describe('csv parser', () => {
  it('reads a header, quoted commas and a BOM', () => {
    const table = parseCsv('\uFEFFemail,name\n"a,b@example.com","Ada ""A"""\n')
    expect(table.headers).toEqual(['email', 'name'])
    expect(table.rows).toEqual([['a,b@example.com', 'Ada "A"']])
  })

  it('uses semicolons when the header is semicolon-separated', () => {
    const table = parseCsv('email;consent\none@example.com;subscribed\n')
    expect(table.headers).toEqual(['email', 'consent'])
    expect(table.rows).toEqual([['one@example.com', 'subscribed']])
  })

  it('keeps a newline inside quotes', () => {
    const table = parseCsv('email,note\n"one@example.com","line\ntwo"\n')
    expect(table.rows[0]?.[1]).toBe('line\ntwo')
  })
})
