import { analyzeSms, toGsm7 } from '../sms-segments'

describe('sms segments', () => {
  it('counts GSM-7 as 160 and UCS-2 as 70', () => {
    expect(analyzeSms('Hello')).toMatchObject({ encoding: 'gsm-7', segments: 1, perSegment: 160 })
    expect(analyzeSms('Cześć')).toMatchObject({ encoding: 'ucs-2', perSegment: 70 })
  })

  it('folds Polish letters into GSM-7', () => {
    const folded = toGsm7('Cześć')
    expect(analyzeSms(folded).encoding).toBe('gsm-7')
  })
})
