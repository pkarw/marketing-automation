import { documentFromHtml, documentHasUnsubscribe, setEditorMode, withFooter } from '../document-edit'
import { contrastRatio, meetsWcagAa } from '../contrast'
import { abSplitCounts } from '../../broadcast/split-preview'
import { diffCampaignGraphs } from '../../ai/revision-diff'

describe('email document editing', () => {
  it('opens existing HTML in code mode and does not parse it into blocks', () => {
    const document = documentFromHtml('<table><tr><td>Hello</td></tr></table>', 'Hi')
    expect(document.editorMode).toBe('html')
    expect(document.sections).toEqual([])
    const visual = setEditorMode(document, 'blocks')
    expect(visual.editorMode).toBe('blocks')
    expect(JSON.stringify(visual.sections)).not.toContain('Hello')
    expect(visual.localeOverrides?.en?.bodyHtml).toContain('Hello')
  })

  it('notices a missing unsubscribe token and can add a footer that has one', () => {
    const document = documentFromHtml('<p>Hello</p>')
    expect(documentHasUnsubscribe(document)).toBe(false)
    expect(documentHasUnsubscribe(withFooter(setEditorMode(document, 'blocks')))).toBe(true)
  })

  it('treats a footer whose label is plain text as an unsubscribe link', () => {
    const document = setEditorMode(documentFromHtml('<p>Hello</p>'), 'blocks')
    document.sections = [{
      id: 's',
      layout: '100',
      columns: [{
        id: 'c',
        widthPct: 100,
        blocks: [{ id: 'f', type: 'footer', companyLine: 'Acme', unsubscribeLabel: 'Unsubscribe' }],
      }],
    }]
    expect(documentHasUnsubscribe(document)).toBe(true)
  })
})

describe('brand color contrast', () => {
  it('rates black on white as AA and white on white as not', () => {
    const strong = contrastRatio('#000000', '#ffffff')
    expect(strong).toBeGreaterThan(20)
    expect(meetsWcagAa(strong)).toBe(true)
    expect(meetsWcagAa(contrastRatio('#ffffff', '#ffffff'))).toBe(false)
    expect(contrastRatio('red', '#ffffff')).toBeNull()
  })
})

describe('broadcast sample split', () => {
  it('splits 20 percent of 100 as 10 and 10 now, and 80 later', () => {
    expect(abSplitCounts(100, 20)).toEqual({ sample: 20, variantA: 10, variantB: 10, holdout: 80 })
  })
})

describe('an AI revision diff', () => {
  it('names an added step, a changed subject and a removed step', () => {
    const before = { steps: [{ id: 'a', type: 'send_email', params: { subject: 'Old' } }, { id: 'b', type: 'wait', params: {} }] }
    const after = { steps: [{ id: 'a', type: 'send_email', params: { subject: 'New' } }, { id: 'c', type: 'wait', params: {} }] }
    const lines = diffCampaignGraphs(before, after)
    expect(lines).toEqual(expect.arrayContaining([
      { kind: 'changed', area: 'subject', label: 'a' },
      { kind: 'added', area: 'step', label: 'wait' },
      { kind: 'removed', area: 'step', label: 'wait' },
    ]))
  })
})
