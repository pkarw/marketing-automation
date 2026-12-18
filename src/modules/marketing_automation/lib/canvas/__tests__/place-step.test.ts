import { canPlaceStep, relocateStep } from '../step-tree'
import type { CampaignStep } from '../../engine/types'

function fork(): CampaignStep {
  return {
    id: 'branch',
    type: 'if_else',
    params: {
      condition: { operator: 'AND', rules: [] },
      yesSteps: [{ id: 'inside', type: 'wait', params: { minutes: 5 } }],
      noSteps: [],
    },
  }
}

describe('moving a step onto the canvas', () => {
  it('refuses to drop a branching step inside its own subtree', () => {
    const steps = [fork()]
    expect(canPlaceStep(steps, 'branch', { splitId: 'branch', laneKey: 'yes' })).toBe(false)
    expect(relocateStep(steps, 'branch', { lane: { splitId: 'branch', laneKey: 'yes' }, afterStepId: null })).toEqual(steps)
  })

  it('allows a linear step to move into a lane', () => {
    const steps: CampaignStep[] = [
      { id: 'wait', type: 'wait', params: { minutes: 5 } },
      fork(),
    ]
    expect(canPlaceStep(steps, 'wait', { splitId: 'branch', laneKey: 'no' })).toBe(true)
    const next = relocateStep(steps, 'wait', { lane: { splitId: 'branch', laneKey: 'no' }, afterStepId: null })
    expect(next.map((step) => step.id)).toEqual(['branch'])
    const no = (next[0]?.params.noSteps as CampaignStep[]).map((step) => step.id)
    expect(no).toEqual(['wait'])
  })
})
