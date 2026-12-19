const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { test } = require('node:test')

const root = path.join(__dirname, '..')
const om = (...parts) => path.join(root, 'node_modules', '@open-mercato', ...parts)

function read(file) {
  return fs.readFileSync(file, 'utf8')
}

function versionOf(name) {
  return JSON.parse(read(om(name, 'package.json'))).version
}

test('installed @open-mercato packages are 0.12+', () => {
  for (const name of ['core', 'shared', 'ui', 'ai-assistant', 'events', 'queue', 'telemetry', 'search']) {
    const version = versionOf(name)
    assert.match(version, /^0\.12\./, `${name} is ${version}`)
  }
})

test('CRM tables used by marketing still exist on Open Mercato 0.12', () => {
  const entities = read(om('core', 'src/modules/customers/data/entities.ts'))
  for (const table of [
    'customer_entities',
    'customer_people',
    'customer_deals',
    'customer_deal_people',
    'customer_deal_companies',
    'customer_deal_stage_transitions',
    'customer_person_company_links',
  ]) {
    assert.match(entities, new RegExp(`tableName: '${table}'`))
  }
  assert.match(entities, /fieldName: 'person_entity_id'/)
  assert.match(entities, /name: 'is_primary'/)
  assert.match(entities, /name: 'is_active'/)
  assert.match(entities, /name: 'closure_outcome'/)
})

test('CRM events on 0.12 include deal and person lifecycle ids, and still omit deal.stage_changed', () => {
  const events = read(om('core', 'src/modules/customers/events.ts'))
  for (const id of [
    'customers.person.created',
    'customers.person.updated',
    'customers.deal.created',
    'customers.deal.updated',
    'customers.deal.won',
    'customers.deal.lost',
    'customers.tag.assigned',
  ]) {
    assert.match(events, new RegExp(`id: '${id}'`))
  }
  assert.equal(events.includes('customers.deal.stage_changed'), false)
  assert.match(events, /buildPayload|id: 'customers.deal.updated'/)
})

test('CommandBus ids on 0.12 keep interactions as the canonical write and activities/todos/comments as siblings', () => {
  const interactions = read(om('core', 'src/modules/customers/commands/interactions.ts'))
  const activities = read(om('core', 'src/modules/customers/commands/activities.ts'))
  const todos = read(om('core', 'src/modules/customers/commands/todos.ts'))
  const comments = read(om('core', 'src/modules/customers/commands/comments.ts'))
  const deals = read(om('core', 'src/modules/customers/commands/deals.ts'))
  const tags = read(om('core', 'src/modules/customers/commands/tags.ts'))
  assert.match(interactions, /id: 'customers.interactions.create'/)
  assert.match(activities, /id: 'customers.activities.create'/)
  assert.match(activities, /customers.interactions.create/)
  assert.match(todos, /id: 'customers.todos.create'/)
  assert.match(comments, /id: 'customers.comments.create'/)
  assert.match(deals, /id: 'customers.deals.create'/)
  assert.match(tags, /id: 'customers.tags.assign'/)

  const validators = read(om('core', 'src/modules/customers/data/validators.ts'))
  assert.match(validators, /export const interactionCreateSchema/)
  assert.match(validators, /interactionType: z\.string\(\)/)
  assert.match(validators, /ownerUserId: z\.string\(\)\.uuid\(\)/)
  assert.match(validators, /export const activityCreateSchema/)
  assert.match(validators, /activityType: z\.string\(\)/)
  assert.match(validators, /export const todoLinkWithTodoCreateSchema/)
  assert.match(validators, /createdByUserId: uuid\(\)\.optional\(\)/)
  assert.equal(validators.includes('ownerUserId: uuid().optional()') && validators.includes('todoLinkWithTodoCreateSchema'), true)
  const todoBlock = validators.slice(validators.indexOf('export const todoLinkWithTodoCreateSchema'))
  assert.equal(todoBlock.slice(0, 500).includes('ownerUserId'), false)
  assert.match(validators, /export const dealCreateSchema/)
  assert.match(validators, /personIds: z\.array\(uuid\(\)\)\.optional\(\)/)
  assert.match(validators, /primaryPersonEntityId: uuid\(\)\.nullable\(\)\.optional\(\)/)
})

test('CRM injection spots on 0.12 are still detail:customers.{person,company,deal}:tabs', () => {
  const spots = read(om('core', 'src/modules/customers/extension-points.ts'))
  assert.match(spots, /detail:customers\.person:tabs/)
  assert.match(spots, /detail:customers\.company:tabs/)
  assert.match(spots, /detail:customers\.deal:tabs/)
})

test('@open-mercato/ui 0.12 still exports the primitives this module imports', () => {
  const uiRoot = om('ui', 'src')
  for (const rel of [
    'primitives/button.tsx',
    'primitives/input.tsx',
    'primitives/empty-state.tsx',
    'primitives/status-badge.tsx',
    'primitives/spinner.tsx',
    'primitives/step-indicator.tsx',
    'primitives/color-picker.tsx',
    'primitives/counter-input.tsx',
    'primitives/segmented-control.tsx',
    'primitives/slider.tsx',
    'primitives/image-upload.tsx',
    'primitives/icon-button.tsx',
    'primitives/checkbox-field.tsx',
    'backend/HelpTip.tsx',
    'backend/DataTable.tsx',
    'backend/injection/useGuardedMutation.ts',
    'backend/inputs/EventSelect.tsx',
    'backend/inputs/DurationInput.tsx',
  ]) {
    assert.equal(fs.existsSync(path.join(uiRoot, rel)), true, rel)
  }
  assert.match(read(path.join(uiRoot, 'backend/DataTable.tsx')), /titleHelp\?:/)
})

test('@open-mercato/ai-assistant 0.12 still exposes agent definitions, model factory, and uiParts', () => {
  const agent = read(om('ai-assistant', 'src/modules/ai_assistant/lib/ai-agent-definition.ts'))
  assert.match(agent, /export type AiAgentDefinition|export interface AiAgentDefinition/)
  assert.match(agent, /uiParts\?: string\[\]/)
  assert.equal(fs.existsSync(om('ai-assistant', 'src/modules/ai_assistant/lib/model-factory.ts')), true)
  const tools = read(om('ai-assistant', 'src/modules/ai_assistant/lib/tool-ui-parts.ts'))
  assert.match(tools, /uiParts/)
})

test('MikroORM legacy decorators remain the entity API on 0.12', () => {
  const entities = read(om('core', 'src/modules/customers/data/entities.ts'))
  assert.match(entities, /@mikro-orm\/decorators\/legacy/)
  const marketing = read(path.join(root, 'src/modules/marketing_automation/data/entities.ts'))
  assert.match(marketing, /@mikro-orm\/decorators\/legacy/)
})
