import { withAudienceExcluded } from '../audience'

describe('broadcast exclusions', () => {
  it('leaves an include audience alone when nothing is excluded', () => {
    const include = { operator: 'AND', rules: [{ field: 'orders.count', operator: '>=', value: 1 }] }
    expect(withAudienceExcluded(include, null)).toBe(include)
    expect(withAudienceExcluded(include, { operator: 'AND', rules: [] })).toBe(include)
  })

  it('subtracts the exclusion from everyone or from an include set', () => {
    const exclude = { operator: 'AND', rules: [{ field: 'segments', operator: 'CONTAINS', value: 'staff' }] }
    expect(withAudienceExcluded(null, exclude)).toEqual({ operator: 'NOT', rules: [exclude] })
    const include = { operator: 'AND', rules: [{ field: 'orders.count', operator: '>=', value: 1 }] }
    expect(withAudienceExcluded(include, exclude)).toEqual({
      operator: 'AND',
      rules: [include, { operator: 'NOT', rules: [exclude] }],
    })
  })
})
