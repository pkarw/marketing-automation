import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { IMMEDIATE_TRIGGER_CAPTION, immediateTriggerCaptionKey } from '../trigger-caption'

describe('immediate event trigger caption', () => {
  test('an event trigger is captioned as happening when the event does', () => {
    expect(immediateTriggerCaptionKey([{ kind: 'event' }])).toBe(IMMEDIATE_TRIGGER_CAPTION)
    expect(IMMEDIATE_TRIGGER_CAPTION).toBe('marketing_automation.trigger.event.immediate')
  })

  test('a schedule, and a card with no triggers, are not "as it happens"', () => {
    expect(immediateTriggerCaptionKey([{ kind: 'schedule' }])).toBeNull()
    expect(immediateTriggerCaptionKey([])).toBeNull()
  })

  test('one event among several triggers is enough to show the caption', () => {
    expect(immediateTriggerCaptionKey([{ kind: 'schedule' }, { kind: 'event' }])).toBe(IMMEDIATE_TRIGGER_CAPTION)
  })

  test('the trigger card renders that caption', () => {
    const source = readFileSync(join(__dirname, '..', '..', '..', 'components', 'nodes.tsx'), 'utf8')
    expect(source).toContain('immediateTriggerCaptionKey(data.triggers)')
    expect(source).toContain("t(captionKey, 'as it happens')")
  })
})
