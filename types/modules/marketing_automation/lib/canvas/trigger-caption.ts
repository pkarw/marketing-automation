/**
 * The line under an event trigger's name.
 *
 * An event fires when the thing happens. A schedule does not, so it must not wear the same caption —
 * "as it happens" under "every night" would be a lie about when the campaign starts.
 */
export const IMMEDIATE_TRIGGER_CAPTION = 'marketing_automation.trigger.event.immediate';
export function immediateTriggerCaptionKey(triggers: ReadonlyArray<{
    kind: string;
}>): typeof IMMEDIATE_TRIGGER_CAPTION | null {
    return triggers.some((trigger) => trigger.kind === 'event') ? IMMEDIATE_TRIGGER_CAPTION : null;
}
