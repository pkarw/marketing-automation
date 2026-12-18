import { branchSummary } from '../branch-summary'

const translate = (key: string, fallback: string) => {
  const polish: Record<string, string> = {
    'marketing_automation.canvas.branch.yes': 'Tak',
    'marketing_automation.canvas.branch.no': 'Nie',
    'marketing_automation.canvas.branch.occurred': 'Zdarzenie wystąpiło',
    'marketing_automation.canvas.branch.elapsed': 'Upłynął czas',
    'marketing_automation.canvas.variant.letter': 'Wariant {letter}',
  }
  return polish[key] ?? fallback
}

describe('branch summaries', () => {
  it('names if/else and wait branches without a variant prefix or a raw key', () => {
    expect(branchSummary('if_else', [
      { key: 'no', label: 'marketing_automation.canvas.branch.no' },
      { key: 'yes', label: 'marketing_automation.canvas.branch.yes' },
    ], translate)).toBe('Tak / Nie')
    expect(branchSummary('wait_for_event', [
      { key: 'matched', label: 'marketing_automation.canvas.branch.occurred' },
      { key: 'timeout', label: 'marketing_automation.canvas.branch.elapsed' },
    ], translate)).toBe('Zdarzenie wystąpiło / Upłynął czas')
    expect(branchSummary('if_else', [
      { key: 'yes', label: 'marketing_automation.canvas.branch.yes' },
    ], translate)).not.toContain('marketing_automation.')
  })

  it('keeps lettered names for an A/B split', () => {
    expect(branchSummary('split', [
      { key: 'a', label: '10% off' },
      { key: 'b' },
    ], translate)).toBe('Wariant A — 10% off / Wariant B')
  })
})
