import { z } from "zod";
import { WAIT_FOR_EVENT_STEP_TYPE } from "../lib/engine/depth.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { StepDeps } from "./deps.js";
const stepShape = z.object({
    id: z.string().min(1),
    type: z.string().min(1),
    params: z.record(z.string(), z.unknown()).default({}),
});
const UNIT_MS = { minutes: 60000, hours: 3600000, days: 86400000 } as const;
export function waitTimeoutAt(value: number, unit: keyof typeof UNIT_MS, now: Date): Date {
    return new Date(now.getTime() + value * UNIT_MS[unit]);
}
/**
 * Park until an event arrives, or until the timeout.
 *
 * The executor arms a `marketing_run_waits` row and resumes at this step. A matching event claims
 * the row; the resume worker claims it as timed out when `timeout_at` has passed. Either way the
 * chosen chain (`matchedSteps` or `timeoutSteps`) is what runs next.
 */
export const waitForEventStep: StepHandler<StepDeps> = {
    type: WAIT_FOR_EVENT_STEP_TYPE,
    labelKey: 'marketing_automation.step.wait_for_event.label',
    descriptionKey: 'marketing_automation.step.wait_for_event.description',
    icon: 'clock',
    paramsSchema: z.object({
        eventId: z.string().trim().min(1).max(200),
        timeoutValue: z.number().int().positive(),
        timeoutUnit: z.enum(['minutes', 'hours', 'days']),
        matchedSteps: z.array(stepShape).default([]),
        timeoutSteps: z.array(stepShape).default([]),
    }),
    uiFields: [
        { name: 'eventId', kind: 'text', labelKey: 'marketing_automation.step.wait_for_event.param.eventId', required: true },
        { name: 'timeoutValue', kind: 'number', labelKey: 'marketing_automation.step.wait_for_event.param.timeoutValue', required: true },
        {
            name: 'timeoutUnit',
            kind: 'select',
            labelKey: 'marketing_automation.step.wait_for_event.param.timeoutUnit',
            required: true,
            options: [
                { value: 'minutes', labelKey: 'marketing_automation.step.wait_for_event.unit.minutes' },
                { value: 'hours', labelKey: 'marketing_automation.step.wait_for_event.unit.hours' },
                { value: 'days', labelKey: 'marketing_automation.step.wait_for_event.unit.days' },
            ],
        },
    ],
    async execute() {
        return { status: 'skipped', detail: 'wait_for_event is resolved by the executor' };
    },
};
