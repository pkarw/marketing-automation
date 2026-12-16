import { evaluateSendGates } from "./policy.js";
import { getStepDefinition } from "./steps.js";
import type { CampaignStep, GateDecision, JourneyRunOutcome, SendPolicy, StepChannel, StepLogEntry } from "./types.js";
export type StepEffectHandlers = {
    checkSendGates: (step: CampaignStep, channel: Exclude<StepChannel, null>, now: Date) => Promise<GateDecision>;
    recordSuppression: (step: CampaignStep, channel: Exclude<StepChannel, null>, reason: string, now: Date) => Promise<void>;
    executeStep: (step: CampaignStep, now: Date) => Promise<{
        meta?: Record<string, unknown>;
    } | void>;
};
export type ExecuteJourneyInput = {
    steps: CampaignStep[];
    startIndex: number;
    now: Date;
    effects: StepEffectHandlers;
    existingLog?: StepLogEntry[];
};
/**
 * Pure sequential journey executor.
 *
 * Critical invariant — the two kinds of stop are NEVER conflated:
 * - A `wait` step has done its job -> resumes at `index + 1` (AFTER the wait).
 * - A send-gate deferral (`quiet_hours`, `contact_paused`, `preferred_send_hour`)
 *   has NOT sent the message yet -> resumes at `index` (AT the same step).
 */
export async function executeJourney(input: ExecuteJourneyInput): Promise<JourneyRunOutcome> {
    const log: StepLogEntry[] = [...(input.existingLog ?? [])];
    const { steps, now, effects } = input;
    for (let index = input.startIndex; index < steps.length; index += 1) {
        const step = steps[index];
        const def = getStepDefinition(step.type);
        // Unknown step types at runtime are skipped so an installation change cannot strand a journey.
        if (!def) {
            log.push({
                stepId: step.id,
                stepType: step.type,
                status: 'skipped',
                reason: 'unknown_step_type',
                at: now.toISOString(),
            });
            continue;
        }
        if (step.type === 'wait') {
            const minutes = Number(step.params.durationMinutes ?? 0);
            if (!Number.isFinite(minutes) || minutes <= 0) {
                log.push({
                    stepId: step.id,
                    stepType: step.type,
                    status: 'skipped',
                    reason: 'zero_wait',
                    at: now.toISOString(),
                });
                continue;
            }
            const resumeAt = new Date(now.getTime() + minutes * 60000);
            log.push({
                stepId: step.id,
                stepType: step.type,
                status: 'waiting',
                reason: 'wait_step',
                at: now.toISOString(),
                resumeAt: resumeAt.toISOString(),
            });
            const nextStep = steps[index + 1] ?? null;
            return {
                status: 'waiting',
                nextStepIndex: index + 1,
                nextStepId: nextStep?.id ?? null,
                resumeAt,
                reason: 'wait_step',
                log,
            };
        }
        if (def.channel) {
            const decision = await effects.checkSendGates(step, def.channel, now);
            if (decision.action === 'drop') {
                await effects.recordSuppression(step, def.channel, decision.reason, now);
                log.push({
                    stepId: step.id,
                    stepType: step.type,
                    status: 'suppressed',
                    reason: decision.reason,
                    at: now.toISOString(),
                });
                continue;
            }
            if (decision.action === 'defer') {
                log.push({
                    stepId: step.id,
                    stepType: step.type,
                    status: 'deferred',
                    reason: decision.reason,
                    at: now.toISOString(),
                    resumeAt: decision.resumeAt.toISOString(),
                });
                return {
                    status: 'waiting',
                    nextStepIndex: index,
                    nextStepId: step.id,
                    resumeAt: decision.resumeAt,
                    reason: decision.reason,
                    log,
                };
            }
        }
        try {
            const outcome = await effects.executeStep(step, now);
            log.push({
                stepId: step.id,
                stepType: step.type,
                status: 'executed',
                at: now.toISOString(),
                ...(outcome?.meta ? { meta: outcome.meta } : {}),
            });
        }
        catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            log.push({
                stepId: step.id,
                stepType: step.type,
                status: 'failed',
                reason: message,
                at: now.toISOString(),
            });
            return {
                status: 'failed',
                stepIndex: index,
                stepId: step.id,
                error: message,
                log,
            };
        }
    }
    return {
        status: 'completed',
        nextStepIndex: steps.length,
        log,
    };
}
export type JourneyPreviewInput = {
    steps: CampaignStep[];
    startAt: Date;
    suppressedByConsent: boolean;
    contactPausedUntil?: Date | null;
    contactMaxPerWeek?: number | null;
    sentLast24Hours: number;
    sentLast7Days: number;
    preferredSendHour?: number | null;
    subjectTimeZone?: string | null;
    policy?: SendPolicy;
};
export type JourneyPreviewResult = {
    entries: StepLogEntry[];
    truncated: boolean;
    completed: boolean;
};
const PREVIEW_MAX_STEPS = 60;
const PREVIEW_MAX_HORIZON_MS = 365 * 24 * 60 * 60 * 1000;
/**
 * Journey preview: drives the REAL `executeJourney` with recording-only side effects,
 * advancing a virtual clock across waits and send-gate deferrals. Zero DB writes, zero emails.
 */
export async function previewJourney(input: JourneyPreviewInput): Promise<JourneyPreviewResult> {
    const entries: StepLogEntry[] = [];
    let cursorIndex = 0;
    let clock = new Date(input.startAt.getTime());
    const horizon = input.startAt.getTime() + PREVIEW_MAX_HORIZON_MS;
    let iterations = 0;
    let simulated24h = input.sentLast24Hours;
    let simulated7d = input.sentLast7Days;
    while (iterations < PREVIEW_MAX_STEPS) {
        iterations += 1;
        const outcome = await executeJourney({
            steps: input.steps,
            startIndex: cursorIndex,
            now: clock,
            effects: {
                checkSendGates: async (_step, _channel, now) => evaluateSendGates({
                    now,
                    suppressedByConsent: input.suppressedByConsent,
                    contactPausedUntil: input.contactPausedUntil,
                    contactMaxPerWeek: input.contactMaxPerWeek,
                    sentLast24Hours: simulated24h,
                    sentLast7Days: simulated7d,
                    preferredSendHour: input.preferredSendHour,
                    subjectTimeZone: input.subjectTimeZone,
                    policy: input.policy,
                }),
                recordSuppression: async () => {
                    // Recording-only preview never mutates sends.
                },
                executeStep: async (step) => {
                    const def = getStepDefinition(step.type);
                    if (def?.channel) {
                        simulated24h += 1;
                        simulated7d += 1;
                    }
                    return { meta: { preview: true } };
                },
            },
        });
        entries.push(...outcome.log);
        if (outcome.status === 'completed') {
            return { entries, truncated: false, completed: true };
        }
        if (outcome.status === 'failed') {
            return { entries, truncated: false, completed: false };
        }
        if (outcome.resumeAt.getTime() > horizon) {
            return { entries, truncated: true, completed: false };
        }
        if (outcome.resumeAt.getTime() <= clock.getTime()) {
            return { entries, truncated: true, completed: false };
        }
        // Reset rolling 24h counter when virtual clock jumps >= 24h.
        if (outcome.resumeAt.getTime() - clock.getTime() >= 24 * 3600000) {
            simulated24h = 0;
        }
        if (outcome.resumeAt.getTime() - clock.getTime() >= 7 * 24 * 3600000) {
            simulated7d = 0;
        }
        clock = outcome.resumeAt;
        cursorIndex = outcome.nextStepIndex;
    }
    return { entries, truncated: true, completed: false };
}
