import { executeRun } from "./engine/executor.js";
import { WAIT_STEP_TYPE } from "./engine/chain-planner.js";
/** A journey longer than this is a loop somebody should look at, not a preview worth rendering. */
const MAX_SIMULATED_STEPS = 60;
/** How far ahead the simulation will follow waits. A year is more than any drip campaign. */
const MAX_HORIZON_DAYS = 365;
/**
 * Replaces every step handler with one that reports instead of acting.
 *
 * `channel` is PRESERVED, because the send gates key off it: a preview whose steps had no channel
 * would show a message escaping quiet hours and the frequency cap, which is the opposite of useful.
 */
function dryHandler(real) {
    if (!real)
        return undefined;
    return {
        ...real,
        async execute() {
            return { status: 'done', detail: 'would run' };
        },
    };
}
/** The last moment the journey touches, which for a trailing pause is when it would resume. */
function endsAtOf(entries, fallback) {
    const last = entries[entries.length - 1];
    if (!last)
        return fallback.toISOString();
    return last.kind === 'pause' ? last.until : last.at;
}
export async function previewJourney(input, { deps, effects, logger }) {
    if (!input.entered) {
        return { entered: false, entries: [], stoppedBecause: 'completed', variantChoices: input.variantChoices, endsAt: null };
    }
    const horizon = new Date(input.now.getTime() + MAX_HORIZON_DAYS * 86400000);
    const entries = [];
    const channels = new Map();
    let clock = input.now;
    let state = {
        id: `preview-${input.campaignId}`,
        campaignId: input.campaignId,
        currentStepIndex: 0,
        stepLog: [],
        context: input.context,
        subjectEntityId: input.subjectEntityId,
    };
    let stoppedBecause = 'completed';
    for (let iteration = 0; iteration < MAX_SIMULATED_STEPS; iteration += 1) {
        const simulated = {
            ...effects,
            now: clock,
            logger,
            getStep: (type) => {
                const real = effects.getStep(type);
                channels.set(type, real?.channel ?? null);
                return dryHandler(real);
            },
            // Nothing is written. A preview that recorded sends would count against the very frequency cap
            // it is trying to explain, and would show up in the campaign's reports as traffic.
            recordSend: async () => { },
            /**
             * The caps are still ASKED, and the answer is simulated rather than reserved.
             *
             * A preview that took a real slot would consume one of the customer's messages to explain what would
             * happen to it — and the reservation counts against the cap, so previewing a journey twice would make
             * the second preview lie about the first. The gate's verdict still comes from real sends, through the
             * `countSendsSince` this preview inherits.
             */
            reserveSendSlot: async (input) => {
                for (const cap of input.caps) {
                    const since = new Date(effects.now.getTime() - cap.windowHours * 3600000);
                    const taken = await effects.countSendsSince(input.subjectEntityId, since);
                    if (taken >= cap.maxMessages)
                        return { reserved: false, reason: cap.reason };
                }
                return { reserved: true, id: 'preview' };
            },
            settleSendSlot: async () => { },
            releaseSendSlot: async () => { },
        };
        const transition = await executeRun(state, input.steps, input.policy, deps, simulated);
        // Only the outcomes this pass added; the executor carries the whole log forward.
        for (const outcome of transition.stepLog.slice(state.stepLog.length)) {
            // A wait is shown as the pause below, which says how long it is and why the journey stopped. Its log
            // entry — written so the step funnel can count who reached it — would print the same wait a second time.
            if (outcome.type === WAIT_STEP_TYPE)
                continue;
            entries.push({
                kind: 'step',
                at: outcome.at,
                stepId: outcome.stepId,
                type: outcome.type,
                status: outcome.status,
                detail: outcome.detail ?? null,
                channel: channels.get(outcome.type) ?? null,
            });
        }
        if (transition.kind === 'completed' || transition.kind === 'exited') {
            stoppedBecause = 'completed';
            break;
        }
        if (transition.kind === 'failed') {
            // A preview does not retry: the author wants to see where it breaks, not five attempts at it.
            stoppedBecause = 'failed';
            break;
        }
        entries.push({
            kind: 'pause',
            at: clock.toISOString(),
            until: transition.resumeAt.toISOString(),
            reason: transition.reason,
        });
        if (transition.resumeAt.getTime() > horizon.getTime()) {
            stoppedBecause = 'horizon';
            break;
        }
        clock = transition.resumeAt;
        state = {
            ...state,
            currentStepIndex: transition.nextStepIndex,
            stepLog: transition.stepLog,
            context: transition.context,
        };
        if (iteration === MAX_SIMULATED_STEPS - 1)
            stoppedBecause = 'stepLimit';
    }
    return {
        entered: true,
        entries,
        stoppedBecause,
        variantChoices: input.variantChoices,
        endsAt: endsAtOf(entries, input.now),
    };
}
