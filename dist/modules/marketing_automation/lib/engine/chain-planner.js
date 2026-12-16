export const WAIT_STEP_TYPE = 'wait';
/** A wait of zero or less is a no-op rather than a park — it would otherwise cost a round trip. */
function readWaitMinutes(step) {
    const raw = step.params?.minutes;
    const minutes = typeof raw === 'number' ? raw : Number(raw);
    return Number.isFinite(minutes) ? minutes : 0;
}
/**
 * Plans a walk over the step list, with no I/O.
 *
 * Pure so the sequencing rules are exhaustively testable: the plan stops at the first real
 * wait, and everything after it is deliberately absent — a wait parks the whole remainder of
 * the journey, not just its own position.
 *
 * An unknown step type is still planned as `run`; whether an unregistered type is skipped or
 * fails is the executor's policy, not the planner's.
 */
export function planSteps(steps, startIndex = 0) {
    const plan = [];
    for (let index = Math.max(0, startIndex); index < steps.length; index += 1) {
        const step = steps[index];
        if (!step)
            continue;
        if (step.type === WAIT_STEP_TYPE) {
            const minutes = readWaitMinutes(step);
            if (minutes > 0) {
                plan.push({ kind: 'pause', index, resumeIndex: index + 1, minutes });
                return plan;
            }
            continue;
        }
        plan.push({ kind: 'run', index, step });
    }
    return plan;
}
