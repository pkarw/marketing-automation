import { dealTriggerFiltersMatch, readDealTriggerFilters } from '../deal-filters'
import { classifyDealOutcome } from '../deal-status'

describe('deal trigger filters', () => {
  const trigger = {
    pipelineId: 'pipe-1',
    pipelineStageId: 'stage-1',
    pipelineStage: 'Negotiation',
    outcome: 'open',
    dealSignal: 'stage_changed',
  }

  it('matches when no filter was authored', () => {
    expect(dealTriggerFiltersMatch(null, trigger)).toBe(true)
    expect(readDealTriggerFilters({})).toBeNull()
  })

  it('matches a stage and rejects a different pipeline', () => {
    expect(dealTriggerFiltersMatch({ pipelineStageId: 'stage-1' }, trigger)).toBe(true)
    expect(dealTriggerFiltersMatch({ pipelineId: 'other' }, trigger)).toBe(false)
    expect(dealTriggerFiltersMatch({ outcome: 'stage_changed' }, trigger)).toBe(true)
  })
})

describe('deal outcome', () => {
  it('treats every closed spelling as closed and unknown words as open', () => {
    expect(classifyDealOutcome('win', null)).toBe('won')
    expect(classifyDealOutcome('won', null)).toBe('won')
    expect(classifyDealOutcome('loose', null)).toBe('lost')
    expect(classifyDealOutcome('open', 'won')).toBe('won')
    expect(classifyDealOutcome('Qualified', null)).toBe('open')
    expect(classifyDealOutcome('closed', null)).toBe('closed')
  })
})
