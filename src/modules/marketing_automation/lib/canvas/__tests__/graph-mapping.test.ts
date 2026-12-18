import {
  AUDIENCE_NODE_ID,
  TRIGGER_ENTRY_NODE_ID,
  autoArrange,
  definitionToGraph,
  mergeNodeId,
  readCanvasFromGraph,
  slotNodeId,
  triggerNodeId,
} from '../graph-mapping'
import type { CampaignDefinition, CampaignStep } from '../../engine/types'
import type { CampaignTriggerInput } from '../../../data/validators'

const step = (id: string, type = 'send_email'): CampaignStep => ({ id, type, params: {} })
const onOrder: CampaignTriggerInput = { kind: 'event', eventId: 'sales.order.created' }
const onSignup: CampaignTriggerInput = { kind: 'event', eventId: 'customers.person.created' }
const nightly: CampaignTriggerInput = { kind: 'schedule', scheduleValue: '1d', reentryAfterDays: 30 }

const definition = (over: Partial<CampaignDefinition> = {}): CampaignDefinition => ({
  version: 1,
  audience: null,
  steps: [],
  ...over,
})

const pairs = (edges: Array<{ source: string; target: string }>) => edges.map((edge) => `${edge.source}->${edge.target}`)

describe('definitionToGraph — nodes', () => {
  test('the audience node is always present, under one trigger card', () => {
    const { nodes } = definitionToGraph(definition(), [])
    expect(nodes.map((node) => node.id)).toEqual([
      TRIGGER_ENTRY_NODE_ID,
      AUDIENCE_NODE_ID,
      slotNodeId(null),
    ])
    expect(nodes.find((node) => node.id === AUDIENCE_NODE_ID)).toMatchObject({ type: 'audience' })
    expect(nodes.find((node) => node.type === 'triggerEntry')).toMatchObject({
      data: { triggers: [] },
    })
  })

  test('a missing audience is flagged as everyone', () => {
    const audience = definitionToGraph(definition({ audience: null }), []).nodes
      .find((node) => node.id === AUDIENCE_NODE_ID)
    expect(audience?.type === 'audience' ? audience.data : null).toEqual({ audience: null, isEveryone: true })
  })

  test('a present audience is not flagged as everyone', () => {
    const expression = { field: 'orders.count', operator: '>=' as const, value: 1 }
    const audience = definitionToGraph(definition({ audience: expression }), []).nodes
      .find((node) => node.id === AUDIENCE_NODE_ID)
    expect(audience?.type === 'audience' ? audience.data : null).toEqual({ audience: expression, isEveryone: false })
  })

  test('every trigger is a chip on one entry card, not a node of its own', () => {
    const { nodes } = definitionToGraph(definition(), [onOrder, onSignup, nightly])
    const entries = nodes.filter((node) => node.type === 'triggerEntry')
    expect(entries).toHaveLength(1)
    expect(entries[0].type === 'triggerEntry' ? entries[0].data.triggers : []).toEqual([onOrder, onSignup, nightly])
  })

  test('every step becomes a node carrying its index', () => {
    const { nodes } = definitionToGraph(definition({ steps: [step('s1'), step('s2', 'wait')] }), [])
    expect(nodes.filter((node) => node.type === 'step').map((node) => [node.id, node.type === 'step' ? node.data.index : -1]))
      .toEqual([['s1', 0], ['s2', 1]])
  })
})

describe('definitionToGraph — derived edges', () => {
  test('triggers arrive as one edge into the audience', () => {
    const { edges } = definitionToGraph(definition(), [onOrder, onSignup])
    expect(pairs(edges)).toContain(`${TRIGGER_ENTRY_NODE_ID}->${AUDIENCE_NODE_ID}`)
    expect(edges.some((edge) => edge.source.startsWith('trigger:'))).toBe(false)
  })

  test('the steps form one chain starting at the audience and ending on a slot', () => {
    const { edges } = definitionToGraph(definition({ steps: [step('s1'), step('s2'), step('s3')] }), [])
    expect(pairs(edges)).toEqual([
      `${TRIGGER_ENTRY_NODE_ID}->${AUDIENCE_NODE_ID}`,
      [AUDIENCE_NODE_ID, 's1'].join('->'),
      's1->s2',
      's2->s3',
      `s3->${slotNodeId(null)}`,
    ])
  })

  test('a wait step is an ordinary node in the chain, not a synthesized one', () => {
    const steps = [step('s1'), step('w1', 'wait'), step('s2')]
    const { nodes, edges } = definitionToGraph(definition({ steps }), [])
    expect(nodes.filter((node) => node.type === 'step')).toHaveLength(3)
    expect(pairs(edges)).toContain('s1->w1')
    expect(pairs(edges)).toContain('w1->s2')
  })

  test('the edge into a step says where a new step would be inserted', () => {
    const { edges } = definitionToGraph(definition({ steps: [step('s1'), step('s2')] }), [])
    const intoSecond = edges.find((edge) => edge.target === 's2')
    expect(intoSecond?.data.insert).toEqual({ lane: null, afterStepId: 's1' })
    const intoFirst = edges.find((edge) => edge.target === 's1')
    expect(intoFirst?.data.insert).toEqual({ lane: null, afterStepId: null })
  })
})

describe('layout round trip', () => {
  test('saved dagre positions are used instead of a fresh layout', () => {
    const canvas = { layout: 'dagre' as const, nodePositions: { audience: { x: 11, y: 22 }, s1: { x: 33, y: 44 } } }
    const { nodes } = definitionToGraph(definition({ steps: [step('s1')], canvas }), [])
    expect(nodes.find((node) => node.id === AUDIENCE_NODE_ID)!.position).toEqual({ x: 11, y: 22 })
    expect(nodes.find((node) => node.id === 's1')!.position).toEqual({ x: 33, y: 44 })
  })

  test('column-era positions are ignored, because they describe a different graph', () => {
    const canvas = { nodePositions: { audience: { x: 11, y: 22 }, s1: { x: 33, y: 44 } } }
    const { nodes } = definitionToGraph(definition({ steps: [step('s1')], canvas }), [])
    expect(nodes.find((node) => node.id === AUDIENCE_NODE_ID)!.position).not.toEqual({ x: 11, y: 22 })
  })

  test('positions survive a graph round trip unchanged', () => {
    const first = definitionToGraph(definition({ steps: [step('s1')] }), [onOrder])
    const canvas = readCanvasFromGraph(first.nodes, { x: 5, y: 6, zoom: 1.25 })
    const again = definitionToGraph(definition({ steps: [step('s1')], canvas }), [onOrder])
    expect(readCanvasFromGraph(again.nodes, canvas.viewport)).toEqual(canvas)
  })

  test('a position for a node that no longer exists is dropped rather than accumulating', () => {
    const canvas = { layout: 'dagre' as const, nodePositions: { audience: { x: 1, y: 2 }, deletedStep: { x: 9, y: 9 } } }
    const { nodes } = definitionToGraph(definition({ canvas }), [])
    const positions = readCanvasFromGraph(nodes).nodePositions ?? {}
    expect(positions.deletedStep).toBeUndefined()
    expect(positions.audience).toEqual({ x: 1, y: 2 })
  })
})

describe('autoArrange', () => {
  test('discards manual positions but keeps the viewport, and runs top to bottom', () => {
    const canvas = { viewport: { x: 1, y: 2, zoom: 2 }, nodePositions: { audience: { x: 999, y: 999 } }, layout: 'dagre' as const }
    const arranged = autoArrange(definition({ steps: [step('s1'), step('s2')], canvas }), [onOrder])
    expect(arranged.viewport).toEqual(canvas.viewport)
    expect(arranged.layout).toBe('dagre')
    expect(arranged.nodePositions!.audience).not.toEqual({ x: 999, y: 999 })
    expect(arranged.nodePositions!.s1.y).toBeLessThan(arranged.nodePositions!.s2.y)
  })
})

describe('triggerNodeId', () => {
  test('is derived from the trigger content so a chip survives a save', () => {
    expect(triggerNodeId(onOrder)).toBe('trigger:event:sales.order.created')
    expect(triggerNodeId(nightly)).toBe('trigger:schedule:customers:1d')
    expect(triggerNodeId({ ...onOrder })).toBe(triggerNodeId(onOrder))
  })
})

describe('definitionToGraph — splits', () => {
  const splitDefinition = (): CampaignDefinition => ({
    version: 1,
    audience: null,
    steps: [
      { id: 'before', type: 'add_tag', params: {} },
      {
        id: 'split-1',
        type: 'split',
        params: {
          variants: [
            { key: 'a', weight: 3, label: '10% off', steps: [{ id: 'a-1', type: 'send_email', params: {} }] },
            { key: 'b', weight: 1, steps: [{ id: 'b-1', type: 'send_email', params: {} }] },
          ],
        },
      },
      { id: 'after', type: 'add_tag', params: {} },
    ],
  })

  test('renders a split node carrying each lane share and its label', () => {
    const { nodes } = definitionToGraph(splitDefinition(), [])
    const split = nodes.find((node) => node.id === 'split-1')
    expect(split?.type).toBe('split')
    expect(split?.type === 'split' ? split.data.variants : []).toEqual([
      { key: 'a', weight: 3, share: 0.75, stepCount: 1, label: '10% off' },
      { key: 'b', weight: 1, share: 0.25, stepCount: 1 },
    ])
  })

  test('renders lane steps and tells each one which lane it belongs to', () => {
    const { nodes } = definitionToGraph(splitDefinition(), [])
    const laneStep = nodes.find((node) => node.id === 'b-1')
    expect(laneStep?.type === 'step' ? laneStep.data.lane : null).toEqual({ splitId: 'split-1', laneKey: 'b' })
  })

  test('lanes fan out from the split and rejoin at a merge, not at the next step', () => {
    const { edges, nodes } = definitionToGraph(splitDefinition(), [])
    const joined = pairs(edges)
    expect(nodes.some((node) => node.id === mergeNodeId('split-1') && node.type === 'merge')).toBe(true)
    expect(joined).toContain('before->split-1')
    expect(joined).toContain('split-1->a-1')
    expect(joined).toContain('split-1->b-1')
    expect(joined).toContain(`a-1->${mergeNodeId('split-1')}`)
    expect(joined).toContain(`b-1->${mergeNodeId('split-1')}`)
    expect(joined).toContain(`${mergeNodeId('split-1')}->after`)
    expect(joined).not.toContain('a-1->after')
    expect(joined).not.toContain('split-1->after')
    const named = edges.find((edge) => edge.target === 'a-1')
    expect(named?.data.variantLabel).toBe('10% off')
    expect(named?.data.variantShare).toBe(0.75)
  })

  test('an empty lane ends on a slot that still reaches the merge', () => {
    const empty: CampaignDefinition = {
      version: 1,
      audience: null,
      steps: [
        { id: 'split-1', type: 'split', params: { variants: [
          { key: 'a', weight: 1, steps: [{ id: 'a-1', type: 'send_email', params: {} }] },
          { key: 'b', weight: 1, steps: [] },
        ] } },
        { id: 'after', type: 'add_tag', params: {} },
      ],
    }
    const joined = pairs(definitionToGraph(empty, []).edges)
    const emptySlot = slotNodeId({ splitId: 'split-1', laneKey: 'b' })
    expect(joined).toContain(`split-1->${emptySlot}`)
    expect(joined).toContain(`${emptySlot}->${mergeNodeId('split-1')}`)
    expect(joined).toContain(`a-1->${mergeNodeId('split-1')}`)
    expect(joined).toContain(`${mergeNodeId('split-1')}->after`)
    expect(joined).not.toContain('split-1->after')
  })

  test('lanes are laid out so nodes never overlap', () => {
    const { nodes } = definitionToGraph(splitDefinition(), [])
    const positions = nodes.map((node) => `${node.position.x}:${node.position.y}`)
    expect(new Set(positions).size).toBe(positions.length)
  })

  test('a saved position still wins for a lane step', () => {
    const input = splitDefinition()
    input.canvas = { layout: 'dagre', nodePositions: { 'b-1': { x: 11, y: 22 } } }
    const { nodes } = definitionToGraph(input, [])
    expect(nodes.find((node) => node.id === 'b-1')?.position).toEqual({ x: 11, y: 22 })
  })

  test('every edge id is unique, which React Flow requires', () => {
    const { edges } = definitionToGraph(splitDefinition(), [
      { kind: 'event', eventId: 'customers.person.created' },
    ])
    expect(new Set(edges.map((edge) => edge.id)).size).toBe(edges.length)
  })

  test('the trunk runs downward and the two lanes sit on different x positions', () => {
    const { nodes } = definitionToGraph(splitDefinition(), [])
    const y = (id: string) => nodes.find((node) => node.id === id)!.position.y
    const x = (id: string) => nodes.find((node) => node.id === id)!.position.x
    expect(y(TRIGGER_ENTRY_NODE_ID)).toBeLessThan(y(AUDIENCE_NODE_ID))
    expect(y('before')).toBeLessThan(y('split-1'))
    expect(y('split-1')).toBeLessThan(y('a-1'))
    expect(y('a-1')).toBeLessThan(y(mergeNodeId('split-1')))
    expect(x('a-1')).not.toBe(x('b-1'))
  })

  test('sibling lanes leave room for the labels on the edges between them', () => {
    const { nodes } = definitionToGraph(splitDefinition(), [])
    const x = (id: string) => nodes.find((node) => node.id === id)!.position.x
    // Labels are drawn at the midpoint of each edge out of the split. Those midpoints only stay
    // apart when the lane cards themselves are more than a label-width apart.
    expect(Math.abs(x('a-1') - x('b-1'))).toBeGreaterThanOrEqual(480)
  })
})

describe('definitionToGraph — more than two lanes', () => {
  test('each lane gets its own column, and each rejoins at the merge', () => {
    const input: CampaignDefinition = {
      version: 1,
      audience: null,
      steps: [
        { id: 'sp', type: 'split', params: { variants: [
          { key: 'a', weight: 1, steps: [{ id: 'a1', type: 'send_email', params: {} }] },
          { key: 'b', weight: 1, steps: [{ id: 'b1', type: 'send_email', params: {} }] },
          { key: 'c', weight: 1, steps: [{ id: 'c1', type: 'send_email', params: {} }] },
        ] } },
        { id: 'after', type: 'add_tag', params: {} },
      ],
    }
    const { nodes, edges } = definitionToGraph(input, [])
    const laneXs = ['a1', 'b1', 'c1'].map((id) => nodes.find((node) => node.id === id)!.position.x)
    expect(new Set(laneXs).size).toBe(3)
    const joined = pairs(edges)
    for (const laneStep of ['a1', 'b1', 'c1']) {
      expect(joined).toContain(`sp->${laneStep}`)
      expect(joined).toContain(`${laneStep}->${mergeNodeId('sp')}`)
      expect(joined).not.toContain(`${laneStep}->after`)
    }
  })
})

describe('triggerNodeId — schedules', () => {
  test('two schedules at the same interval over different sources stay two chips', () => {
    const overCustomers = { kind: 'schedule', scheduleValue: '1d', reentryAfterDays: null, sweepSource: 'customers', sweepParams: {} } as CampaignTriggerInput
    const overOrders = { kind: 'schedule', scheduleValue: '1d', reentryAfterDays: null, sweepSource: 'fulfilled_orders', sweepParams: {} } as CampaignTriggerInput
    expect(triggerNodeId(overCustomers)).not.toBe(triggerNodeId(overOrders))

    const input: CampaignDefinition = { version: 1, audience: null, steps: [] }
    const { nodes } = definitionToGraph(input, [overCustomers, overOrders])
    const entry = nodes.find((node) => node.type === 'triggerEntry')
    expect(entry?.type === 'triggerEntry' ? entry.data.triggers : []).toHaveLength(2)
  })

  test('a schedule with no source recorded is treated as the population source', () => {
    const legacy = { kind: 'schedule', scheduleValue: '1d', reentryAfterDays: null, sweepParams: {} } as unknown as CampaignTriggerInput
    expect(triggerNodeId(legacy)).toBe('trigger:schedule:customers:1d')
  })
})
