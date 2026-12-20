import type { AwilixContainer } from "awilix";
import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaign, MarketingCampaignRun, MarketingMessageSendEvent } from "../data/entities.js";
import { campaignDefinitionSchema } from "../data/validators.js";
import type { CampaignTriggerInput } from "../data/validators.js";
import type { StepDeps } from "../steps/deps.js";
import { matchesAudience } from "./engine/audience.js";
import { dealTriggerFiltersMatch, readDealTriggerFilters } from "./engine/deal-filters.js";
import { subjectHasOpenDeal } from "./crm/deal-read.js";
import { resolvePauseOnOpenDeal } from "./deal-guard-policy.js";
import { executeRun } from "./engine/executor.js";
import type { ExecutorSideEffects, SendPolicy } from "./engine/executor.js";
import { getMarketingStep } from "./engine/registry.js";
import type { AutomationContext, CampaignDefinition, EngineLogger, StepOutcome } from "./engine/types.js";
import { buildCampaignCommandContext } from "./command-context.js";
import { findCampaignsForEvent } from "./campaign-lookup.js";
import { describeVariantChoices } from "./engine/split.js";
import { assignBroadcastBucket, batchDelayMs, broadcastSendAt } from "./engine/broadcast.js";
import { resolveReentryPolicy } from "./engine/reentry.js";
import type { CampaignReentry } from "./engine/reentry.js";
import { broadcastConfigSchema } from "./email/schema.js";
import { campaignExitMatches } from "./journey-exit.js";
import { armRunWait, decideRunWait } from "./run-waits.js";
import { loadPreferredSendHour } from "./analytics/send-time.js";
import { isSuppressedByConsent } from "./consent.js";
import { loadConsentPolicy } from "./consent-policy.js";
import { occurrenceKeyFor } from "./occurrence.js";
import { loadTierThresholds } from "./tiers.js";
import { recordDeadLetter } from "./dead-letter.js";
import { releaseSendSlot, reserveSendSlot, settleSendSlot } from "./send-slots.js";
import { campaignPriority, evaluateSubjectFatigue } from "./fatigue.js";
import { mergeRunContext } from "./run-context.js";
import { applyTransition, claimRun, countRunsStartedSince, countSendsSince, createRun, failRun, hasActiveRun, hasRecentRun, recordSend, } from "./runs.js";
import type { RunScope } from "./runs.js";
import { buildSubjectDocument, loadSinceAggregate, loadSubjectTimeZone } from "./subject-document.js";
import type { SubjectDocument } from "./engine/types.js";
import { reportError } from "@open-mercato/telemetry";
import { loadSegmentDefinitions } from "./segments.js";
import { loadContactPreference } from "./preferences.js";
import { isErasedSubject } from "./gdpr.js";
/**
 * Per-subject run budget, across every campaign, inside {@link RUN_BUDGET_WINDOW_MINUTES}.
 *
 * This is the cascade guard, and it replaced an in-context depth counter that could not work: a
 * step assigning a tag causes `customers.tag.assigned`, which is itself a trigger, but that event
 * is emitted by the `customers` module and carries nothing of ours, so nothing could increment a
 * depth across the hop. A budget the database can answer bounds the cycle however many campaigns
 * are in it, and doubles as protection against an event storm from an import.
 */
export const MAX_RUNS_PER_SUBJECT = 20;
export const RUN_BUDGET_WINDOW_MINUTES = 60;
export type DispatchDeps = {
    em: EntityManager;
    container: AwilixContainer;
    logger: EngineLogger;
    /**
     * The clock this unit of work started from, and the fallback when no `clock` is injected.
     *
     * Not the time to claim a run with: see `clock`.
     */
    now: Date;
    /**
     * How to read the CURRENT time, re-read at each per-subject boundary.
     *
     * A worker builds its deps once and `now` is a single `Date` taken then, which was being written
     * straight into `claimed_at`. A sweep tick walks up to `MAX_ROWS_PER_TICK` candidates and executes
     * each inline, so by the end of a long tick that timestamp is already older than the 15-minute claim
     * lease — and the every-minute due-run scan then re-claims runs that are still executing and replays
     * them from `current_step_index`. `applyTransition` re-asserts the claim token, so the stored result
     * stays consistent; the message goes out twice all the same. The same frozen clock also shifts quiet
     * hours and the frequency-cap window by however long the tick has been running.
     *
     * Optional so a test can leave it out and keep the fixed `now` it injected; production wiring
     * (`workers/shared.ts`) supplies the real clock.
     */
    clock?: () => Date;
    scope: RunScope;
    /** Schedules the delayed continuation. Injected so the engine never imports the queue. */
    enqueueResume(runId: string, delayMs: number): Promise<void>;
};
/**
 * The same deps with the clock re-read, for one subject's worth of work.
 *
 * Applied at every boundary that decides something about ONE subject — the re-entry guards, enrolment
 * and a resume — because those are what claim runs and evaluate timing gates.
 */
export function atCurrentTime(deps: DispatchDeps): DispatchDeps {
    const now = deps.clock ? deps.clock() : deps.now;
    return now === deps.now ? deps : { ...deps, now };
}
export function readSendPolicyOf(definition: CampaignDefinition): SendPolicy {
    return readSendPolicy(definition);
}
export function readDefinition(campaign: MarketingCampaign): CampaignDefinition {
    return campaignDefinitionSchema.parse(campaign.definition) as CampaignDefinition;
}
function readSendPolicy(definition: CampaignDefinition, pauseOnOpenDeal = false): SendPolicy {
    return {
        frequencyCap: definition.sendPolicy?.frequencyCap ?? null,
        quietHours: definition.sendPolicy?.quietHours ?? null,
        optimizeSendTime: definition.sendPolicy?.optimizeSendTime === true,
        sendHour: definition.sendPolicy?.sendHour ?? null,
        pauseOnOpenDeal,
        openDealHoldDays: definition.sendPolicy?.openDealHoldDays,
        serviceGuard: definition.sendPolicy?.serviceGuard !== false,
        serviceGuardHoldDays: definition.sendPolicy?.serviceGuardHoldDays ?? 14,
        serviceGuardBehavior: definition.sendPolicy?.serviceGuardBehavior ?? 'hold',
        invoiceGuard: definition.sendPolicy?.invoiceGuardBypass !== true,
        invoiceGuardHoldDays: definition.sendPolicy?.invoiceGuardHoldDays ?? 30,
        invoiceGuardBehavior: definition.sendPolicy?.invoiceGuardBehavior
            ?? (definition.sendPolicy?.invoiceGuardAction === 'skip_step' ? 'skip' : definition.sendPolicy?.invoiceGuardAction === 'exit_journey' ? 'exit' : 'hold'),
    };
}
async function policyFor(deps: DispatchDeps, campaign: MarketingCampaign, definition: CampaignDefinition): Promise<SendPolicy> {
    const broadcast = campaign.mode === 'broadcast'
        ? broadcastConfigSchema.safeParse(campaign.broadcastConfig ?? {})
        : null;
    const broadcastFlag = broadcast?.success ? broadcast.data.pauseOnOpenDeal : undefined;
    const explicit = definition.sendPolicy?.pauseOnOpenDeal ?? broadcastFlag;
    const pauseOnOpenDeal = await resolvePauseOnOpenDeal(deps.container, deps.scope, explicit);
    return readSendPolicy(definition, pauseOnOpenDeal);
}
/**
 * The executor's side effects for a real run.
 *
 * Exported so the journey preview can drive the SAME engine with the same reads — timezone, send
 * history, learned hour — while replacing only the writes. A preview built on a second set of effects
 * would answer a slightly different question than the one the campaign will actually ask.
 */
export function buildEffects(deps: DispatchDeps, run: {
    id: string;
    campaignId: string;
    subjectEntityId: string | null;
}): ExecutorSideEffects<StepDeps> {
    let consentPolicy: ReturnType<typeof loadConsentPolicy> | null = null;
    return {
        getStep: (type) => getMarketingStep(type) as ReturnType<ExecutorSideEffects<StepDeps>['getStep']>,
        countSendsSince: (subjectEntityId, since) => countSendsSince(deps.em, subjectEntityId, deps.scope, since),
        recordSend: (entry) => recordSend(deps.em, {
            scope: deps.scope,
            campaignId: run.campaignId,
            runId: run.id,
            stepId: entry.stepId,
            subjectEntityId: run.subjectEntityId,
            channel: entry.channel,
            status: entry.status,
            suppressionReason: entry.suppressionReason,
            // The moment of the send, not the worker's start instant: a long chain would otherwise
            // backdate every send to when the job began and skew the frequency-cap window.
            sentAt: new Date(),
        }),
        reserveSendSlot: (input) => reserveSendSlot(deps.em, {
            scope: deps.scope,
            subjectEntityId: input.subjectEntityId,
            campaignId: run.campaignId,
            runId: run.id,
            stepId: input.stepId,
            channel: input.channel,
            caps: input.caps,
            // The moment of the reservation, which is what every cap window filters on — not the worker's start
            // instant, which would backdate a long chain's sends and widen the window.
            now: new Date(),
        }),
        settleSendSlot: (id, status) => settleSendSlot(deps.em, deps.scope, id, status),
        releaseSendSlot: (id) => releaseSendSlot(deps.em, deps.scope, id),
        loadContactPreference: async (subjectEntityId) => (subjectEntityId
            ? loadContactPreference(deps.em, deps.scope, subjectEntityId)
            : null),
        evaluateFatigue: async (input) => {
            const campaign = await findOneWithDecryption(deps.em, MarketingCampaign, { id: run.campaignId, ...deps.scope }, undefined, deps.scope);
            const channel = input.channel === 'sms' ? 'sms' : input.channel === 'push' ? 'portal' : 'email';
            return evaluateSubjectFatigue(deps.em, deps.scope, {
                subjectEntityId: input.subjectEntityId,
                channel,
                priority: campaignPriority(campaign?.definition ?? null),
                salesChannelId: campaign?.salesChannelId ?? null,
                now: new Date(),
                campaignId: run.campaignId,
                runId: run.id,
            });
        },
        isHoldoutHeld: async (subjectEntityId, purpose) => {
            if (!subjectEntityId)
                return false;
            const { resolveHoldoutSuppression } = await import("./holdout.js");
            const result = await resolveHoldoutSuppression(deps.em, deps.scope, subjectEntityId, deps.now ?? new Date(), {
                campaignId: run.campaignId,
                purpose: purpose ?? 'promotional',
            });
            return result.held;
        },
        isChannelSuppressed: async (subjectEntityId, channel) => {
            if (!subjectEntityId)
                return false;
            // Only the channels consent is modelled for; an unknown channel is not silently refused.
            if (channel !== 'email' && channel !== 'sms' && channel !== 'push')
                return false;
            // Loaded once per run, not once per step: the policy is a tenant setting, and a chain of
            // three emails should not re-read it three times.
            consentPolicy ??= loadConsentPolicy(deps.container, deps.em, deps.scope);
            const policy = await consentPolicy;
            return isSuppressedByConsent(deps.em, subjectEntityId, deps.scope, channel, {
                unrecordedAllowsSending: policy.unrecordedConsentAllowsSending,
            });
        },
        resolveTimeZone: (subjectEntityId) => subjectEntityId
            ? loadSubjectTimeZone(deps.em, subjectEntityId, deps.scope)
            : Promise.resolve('UTC'),
        // Only ever called when the policy asked for it — see the executor's gate chain. One query per
        // send is affordable; one query per send nobody wanted is not.
        hasOpenActiveDeal: async (subjectEntityId) => {
            if (!subjectEntityId)
                return false;
            return subjectHasOpenDeal(deps.em, subjectEntityId, deps.scope);
        },
        hasOpenServiceCase: async (subjectEntityId) => {
            if (!subjectEntityId)
                return false;
            const { loadOpenServiceCases } = await import("./service-guard-read.js");
            const cases = await loadOpenServiceCases(deps.em, deps.scope, subjectEntityId);
            return cases.length > 0;
        },
        hasOverdueInvoice: async (subjectEntityId) => {
            if (!subjectEntityId)
                return false;
            const { subjectHasActiveInvoiceGuard } = await import("./invoice-guard.js");
            return subjectHasActiveInvoiceGuard(deps.em, deps.scope, subjectEntityId);
        },
        resolvePreferredSendHour: async (subjectEntityId) => {
            if (!subjectEntityId)
                return null;
            const timeZone = await loadSubjectTimeZone(deps.em, subjectEntityId, deps.scope);
            return loadPreferredSendHour(deps.em, subjectEntityId, deps.scope, timeZone);
        },
        evaluateBranch: async (step, ctx) => {
            if (!run.subjectEntityId)
                return 'no';
            try {
                const subject = await buildSubjectDocument(deps.em, run.subjectEntityId, deps.scope, {}, deps.now);
                const startedAt = typeof ctx.occurredAt === 'string' ? new Date(ctx.occurredAt) : deps.now;
                const since = await loadSinceAggregate(deps.em, run.subjectEntityId, deps.scope, startedAt, deps.now);
                const [opened, clicked] = await Promise.all([
                    deps.em.count(MarketingMessageSendEvent, { ...deps.scope, runId: run.id, type: 'opened' }),
                    deps.em.count(MarketingMessageSendEvent, { ...deps.scope, runId: run.id, type: 'clicked' }),
                ]);
                const document = {
                    ...subject,
                    since,
                    run: { opened: opened > 0, clicked: clicked > 0, ordered: since.orders.count > 0 },
                } as SubjectDocument;
                return matchesAudience(step.params?.condition as never, document, { now: deps.now, logger: deps.logger, campaignId: run.campaignId })
                    ? 'yes'
                    : 'no';
            }
            catch (error) {
                deps.logger.error('[internal] marketing if/else could not be evaluated', {
                    campaignId: run.campaignId,
                    error: error instanceof Error ? error.message : String(error),
                });
                return 'no';
            }
        },
        decideWait: (step) => decideRunWait(deps.em, deps.scope, run.id, step.id, deps.now),
        armWait: async (step, timeoutAt) => {
            const eventId = typeof step.params?.eventId === 'string' ? step.params.eventId : '';
            if (!eventId)
                return;
            await armRunWait(deps.em, deps.scope, {
                runId: run.id,
                campaignId: run.campaignId,
                subjectEntityId: run.subjectEntityId,
                eventId,
                stepId: step.id,
                timeoutAt,
            });
        },
        logger: deps.logger,
        now: deps.now,
    };
}
function buildStepDeps(deps: DispatchDeps): StepDeps {
    return {
        em: deps.em,
        container: deps.container,
        logger: deps.logger,
        now: deps.now,
        scope: deps.scope,
        commandContext: buildCampaignCommandContext(deps.container, deps.scope),
    };
}
async function persist(deps: DispatchDeps, run: {
    id: string;
    campaignId: string;
    subjectEntityId: string | null;
    attempts: number;
}, claimToken: string, steps: CampaignDefinition['steps'], policy: SendPolicy, state: {
    currentStepIndex: number;
    currentStepId?: string | null;
    stepLog: StepOutcome[];
    context: AutomationContext;
}, exit?: {
    expression: CampaignDefinition['exit'];
    startedAt: Date;
    pauseOnOpenDeal?: boolean;
}): Promise<'completed' | 'waiting' | 'retrying' | 'dead'> {
    /**
     * Where a retry resumes if the ORCHESTRATION throws rather than a step.
     *
     * Starts at where this pass started, and advances past every step that finishes. Without it the catch
     * below recorded the run at its starting index, so a journey whose first step is an email sent that email
     * again on every retry — five times, before the dead letter.
     */
    let progress = {
        nextStepIndex: state.currentStepIndex,
        nextStepId: state.currentStepId ?? null,
        stepLog: state.stepLog,
        context: state.context,
    };
    try {
        let stop = false;
        if (exit?.expression && run.subjectEntityId) {
            stop = await campaignExitMatches(deps.em, deps.scope, {
                campaignId: run.campaignId,
                subjectEntityId: run.subjectEntityId,
                expression: exit.expression,
                startedAt: exit.startedAt,
                now: deps.now,
                logger: deps.logger,
            });
        }
        const openDealExit = exit?.pauseOnOpenDeal === true && run.subjectEntityId
            ? await subjectHasOpenDeal(deps.em, run.subjectEntityId, deps.scope).catch(() => false)
            : false;
        if (stop || openDealExit) {
            await applyTransition(deps.em, run.id, deps.scope, claimToken, {
                kind: 'exited',
                stepId: state.currentStepId ?? null,
                stepLog: [
                    ...state.stepLog,
                    {
                        stepId: state.currentStepId ?? '-',
                        type: 'exit',
                        status: 'skipped',
                        at: deps.now.toISOString(),
                        detail: openDealExit && !stop ? 'open active deal' : 'exit condition matched',
                    },
                ],
                context: state.context,
            }, deps.now);
            return 'completed';
        }
        const transition = await executeRun({ id: run.id, campaignId: run.campaignId, subjectEntityId: run.subjectEntityId, ...state }, steps, policy, buildStepDeps(deps), { ...buildEffects(deps, run), reportProgress: (latest) => { progress = latest; } });
        if (transition.kind === 'failed') {
            return recordFailure(deps, run, claimToken, {
                error: transition.error,
                stepLog: transition.stepLog,
                context: transition.context,
                resumeStepIndex: transition.failedIndex,
                resumeStepId: transition.failedStepId,
            });
        }
        await applyTransition(deps.em, run.id, deps.scope, claimToken, transition, deps.now);
        if (transition.kind === 'waiting') {
            const delayMs = Math.max(0, transition.resumeAt.getTime() - deps.now.getTime());
            // The queue job is the fast path; the sweep over due runs is the safety net, so a lost
            // job delays a campaign rather than stranding a customer in it.
            await deps.enqueueResume(run.id, delayMs);
            return 'waiting';
        }
        return 'completed';
    }
    catch (error) {
        // Not a step failure (those come back as a `failed` transition) but a failure of the
        // orchestration itself — a bad definition, an effects query. Resume where the run already was.
        return recordFailure(deps, run, claimToken, {
            error,
            // The progress this pass actually made, not the state it started from.
            stepLog: progress.stepLog,
            context: progress.context,
            resumeStepIndex: progress.nextStepIndex,
            resumeStepId: progress.nextStepId,
        });
    }
}
/** One place that records a failure, so the step path and the orchestration path cannot diverge. */
async function recordFailure(deps: DispatchDeps, run: {
    id: string;
    campaignId: string;
    attempts: number;
}, claimToken: string, input: {
    error: unknown;
    stepLog: StepOutcome[];
    context: AutomationContext;
    resumeStepIndex: number;
    resumeStepId?: string | null;
}): Promise<'retrying' | 'dead'> {
    deps.logger.error('[internal] marketing run failed', {
        runId: run.id,
        campaignId: run.campaignId,
        stepIndex: input.resumeStepIndex,
        error: input.error instanceof Error ? input.error.message : String(input.error),
    });
    reportError(input.error, {
        module: 'marketing_automation',
        code: 'marketing_automation.run_failed',
        attributes: { runId: run.id, campaignId: run.campaignId },
    });
    const outcome = await failRun(deps.em, run.id, deps.scope, claimToken, {
        attempts: run.attempts,
        error: input.error,
        stepLog: input.stepLog,
        resumeStepIndex: input.resumeStepIndex,
        resumeStepId: input.resumeStepId ?? null,
        context: input.context,
    }, deps.now);
    if (outcome.status === 'retrying') {
        // The instant comes from the write that set it, not from a read that could be served stale.
        const delayMs = Math.max(0, (outcome.resumeAt?.getTime() ?? deps.now.getTime()) - deps.now.getTime());
        await deps.enqueueResume(run.id, delayMs);
    }
    return outcome.status;
}
/**
 * How often the same subject may enter one campaign.
 *
 * Three cases, kept explicit because collapsing them onto a nullable number made "do not check"
 * and "only ever once" indistinguishable:
 *
 *  - `unlimited` — every occurrence starts a run. Right for event triggers: each order placed
 *    is its own reason to run.
 *  - `once` — at most one run per subject, ever.
 *  - `cooldown` — at most one run per subject per window. Required for a scheduled sweep, whose
 *    audience ("dormant for 90 days") stays true on every tick.
 */
export type ReentryPolicy = {
    kind: 'unlimited';
} | {
    kind: 'once';
} | {
    kind: 'cooldown';
    afterDays: number;
};
export type StartOutcome = 'started' | 'audience' | 'guard' | 'duplicate';
/**
 * Enrols one subject in one campaign, if the guards and the audience allow it.
 *
 * Shared by the event path and the scheduled sweep on purpose: the two ways a campaign starts
 * must apply the same re-entry guard and the same audience, or a sweep would quietly bypass
 * protections the event path has.
 */
/**
 * The guards that need only a customer's ID, separated from the ones that need to know anything about them.
 *
 * Every check in here — erasure, an active run, the dispatch budget, the re-entry policy — reads
 * `subjectEntityId` and nothing else. They used to run inside `startCampaignForSubject`, AFTER the caller had
 * built a subject document: eleven queries describing somebody in order to discover that they are already
 * mid-journey and will not be enrolled. On a mature campaign under a `once` policy that describes the majority
 * of the population, every pass.
 *
 * Exported so a sweep can ask first and skip the projection entirely. `startCampaignForSubject` still runs
 * them, because a sweep is not the only caller and two passes racing is exactly what these guard against; the
 * second call is four indexed reads against rows the first call just touched.
 *
 * Returns true when enrolment may proceed.
 */
export async function subjectGuardsAllow(campaign: MarketingCampaign, subjectEntityId: string, reentryPolicy: ReentryPolicy, jobDeps: DispatchDeps): Promise<boolean> {
    // The budget and re-entry windows are measured from now, not from when the worker booted.
    const deps = atCurrentTime(jobDeps);
    /**
     * Before every other guard: somebody who asked to be forgotten is never enrolled again.
     *
     * Erasure unlinks their runs, sends and points, and a new run would simply start writing all three again —
     * for a birthday, a reorder reminder or any event that still names their customer id.
     */
    if (await isErasedSubject(deps.em, subjectEntityId, deps.scope))
        return false;
    // Already mid-journey here; a second concurrent entry would double every remaining step.
    if (await hasActiveRun(deps.em, campaign.id, subjectEntityId, deps.scope))
        return false;
    const budgetSince = new Date(deps.now.getTime() - RUN_BUDGET_WINDOW_MINUTES * 60000);
    const recentRuns = await countRunsStartedSince(deps.em, subjectEntityId, deps.scope, budgetSince);
    if (recentRuns >= MAX_RUNS_PER_SUBJECT) {
        deps.logger.warn('[internal] marketing run budget exhausted for subject, refusing to enrol', {
            campaignId: campaign.id,
            subjectEntityId,
            recentRuns,
        });
        return false;
    }
    if (reentryPolicy.kind !== 'unlimited') {
        const since = reentryPolicy.kind === 'once'
            ? null
            : new Date(deps.now.getTime() - reentryPolicy.afterDays * 86400000);
        if (await hasRecentRun(deps.em, campaign.id, subjectEntityId, deps.scope, since))
            return false;
    }
    return true;
}
export async function startCampaignForSubject(campaign: MarketingCampaign, input: {
    subject: SubjectDocument;
    subjectEntityId: string | null;
    triggerEventId: string;
    triggerContext: Record<string, unknown>;
    dispatchDepth: number;
    reentryPolicy: ReentryPolicy;
    /** Identifies the event delivery, so a redelivery cannot start a second run. */
    occurrenceKey?: string | null;
    /** Position in this sweep, so a broadcast can throttle batches. Events pass nothing. */
    batchIndex?: number;
}, jobDeps: DispatchDeps): Promise<StartOutcome> {
    // Enrolment claims a run and evaluates the audience; both want the time it is happening.
    const deps = atCurrentTime(jobDeps);
    if (input.subjectEntityId && !(await subjectGuardsAllow(campaign, input.subjectEntityId, input.reentryPolicy, deps))) {
        return 'guard';
    }
    const definition = readDefinition(campaign);
    if (!matchesAudience(definition.audience, input.subject, { now: deps.now, logger: deps.logger, campaignId: campaign.id })) {
        return 'audience';
    }
    const context: AutomationContext = {
        tenantId: deps.scope.tenantId,
        organizationId: deps.scope.organizationId,
        eventId: input.triggerEventId,
        occurredAt: deps.now.toISOString(),
        dispatchDepth: input.dispatchDepth,
        subjectEntityId: input.subjectEntityId,
        campaignId: campaign.id,
        // Deliberately NO email and NO customer record here. This context is persisted to
        // `marketing_campaign_runs.context`, and `primary_email`/`display_name` are encrypted at rest
        // by the platform — copying them into jsonb would create an unencrypted mirror of PII the rest
        // of the system protects, readable by anyone with plain database access. `send_email` resolves
        // the recipient through the decrypting finder at send time instead, which also means a customer
        // who changes their address mid-journey receives the later steps at the new one.
        trigger: input.triggerContext,
    };
    const broadcast = await planBroadcastEnrolment(campaign, input.subjectEntityId, input.batchIndex ?? 0, deps);
    if (campaign.mode === 'broadcast')
        context.broadcast = true;
    if (broadcast.variantId)
        context.broadcastVariantId = broadcast.variantId;
    if (broadcast.holdout)
        context.broadcastBucket = 'holdout';
    /**
     * Recorded at enrolment from the SAME key the executor flattens with — the subject id.
     *
     * Only for a run that HAS a subject. A subject-less run is flattened with the run's own id, which
     * does not exist yet at this point, so recording anything here would name a lane the run will not
     * walk. Reporting counts the runs it can account for rather than inventing the rest.
     */
    const variantChoices = input.subjectEntityId
        ? describeVariantChoices(definition.steps, input.subjectEntityId)
        : {};
    const run = await createRun(deps.em, {
        campaignId: campaign.id,
        scope: deps.scope,
        subjectEntityId: input.subjectEntityId,
        triggerEventId: input.triggerEventId,
        context,
        occurrenceKey: input.occurrenceKey ?? null,
        variantChoices: Object.keys(variantChoices).length > 0 ? variantChoices : null,
    });
    /**
     * Null means the database refused the insert, for one of two reasons that are the same answer here:
     * this exact delivery already started a run (a redelivered queue job, a repeated provider callback),
     * or this subject already has an ACTIVE run in this campaign and two workers raced past the check
     * above. Either way a second run must not start, and neither is a failure.
     */
    if (!run)
        return 'duplicate';
    if (broadcast.delayMs > 0) {
        const stored = await findOneWithDecryption(deps.em, MarketingCampaignRun, {
            id: run.id,
            tenantId: deps.scope.tenantId,
            organizationId: deps.scope.organizationId,
        }, undefined, deps.scope);
        if (stored) {
            stored.status = 'waiting';
            stored.resumeAt = new Date(deps.now.getTime() + broadcast.delayMs);
            stored.currentStepIndex = 0;
            stored.currentStepId = definition.steps[0]?.id ?? null;
            await deps.em.flush();
        }
        await deps.enqueueResume(run.id, broadcast.delayMs);
        return 'started';
    }
    const claimToken = await claimRun(deps.em, run.id, deps.scope, deps.now);
    if (!claimToken)
        return 'guard';
    await persist(deps, 
    // ZERO, because that is what `createRun` stored. `failRun` treats this as "attempts already
    // recorded before this failure", so passing 1 here made the first failure of a brand-new run record
    // two: it skipped the first five-minute backoff and burned one of the five attempts, dead-lettering
    // after four. The resume path passes the stored value, so this is also the only place the two
    // disagreed.
    { id: run.id, campaignId: campaign.id, subjectEntityId: input.subjectEntityId, attempts: 0 }, claimToken, definition.steps, await policyFor(deps, campaign, definition), { currentStepIndex: 0, stepLog: [], context }, {
        expression: definition.exit,
        startedAt: deps.now,
        pauseOnOpenDeal: definition.exitCriteria?.pauseOnOpenDeal === true,
    });
    return 'started';
}
async function planBroadcastEnrolment(campaign: MarketingCampaign, subjectEntityId: string | null, batchIndex: number, deps: DispatchDeps): Promise<{
    delayMs: number;
    variantId: string | null;
    holdout: boolean;
}> {
    if (campaign.mode !== 'broadcast')
        return { delayMs: 0, variantId: null, holdout: false };
    const parsed = broadcastConfigSchema.safeParse(campaign.broadcastConfig ?? {});
    if (!parsed.success)
        return { delayMs: 0, variantId: null, holdout: false };
    const config = parsed.data;
    const zone = subjectEntityId
        ? await loadSubjectTimeZone(deps.em, subjectEntityId, deps.scope)
        : config.fallbackTimezone;
    const sendAt = broadcastSendAt({
        scheduledAt: config.scheduledAt ?? null,
        useRecipientTimezone: config.useRecipientTimezone,
        fallbackTimezone: config.fallbackTimezone,
        recipientTimezone: zone,
        now: deps.now,
    });
    let delayMs = Math.max(0, sendAt.getTime() - deps.now.getTime());
    delayMs += batchDelayMs(batchIndex, config.batchSize, config.batchIntervalSeconds);
    if (!config.abTest?.enabled)
        return { delayMs, variantId: null, holdout: false };
    const assignment = assignBroadcastBucket({
        subjectKey: subjectEntityId ?? campaign.id,
        samplePercent: config.abTest.samplePercent,
        variants: config.abTest.variants,
        winnerVariantId: config.abTest.winnerVariantId ?? null,
    });
    if (assignment.bucket === 'holdout') {
        const start = config.scheduledAt ? new Date(config.scheduledAt).getTime() : deps.now.getTime();
        const end = start + config.abTest.evaluationWindowMinutes * 60000;
        return { delayMs: Math.max(delayMs, end - deps.now.getTime()), variantId: null, holdout: true };
    }
    return { delayMs, variantId: assignment.variantId, holdout: false };
}
export type DispatchResult = {
    started: number;
    skippedByAudience: number;
    skippedByGuard: number;
    duplicates: number;
};
/**
 * Starts every campaign listening on one platform event, for one subject.
 *
 * A failure is isolated to the campaign that caused it: one broken campaign must not stop the
 * others from reacting to the same event.
 */
export async function dispatchEvent(input: {
    eventId: string;
    eventPayload: Record<string, unknown>;
    subjectEntityId: string | null;
    triggerContext: Record<string, unknown>;
    dispatchDepth?: number;
    /**
     * Narrow this dispatch to ONE campaign.
     *
     * Set by the inbound-hook path, where the event is generic (`inbound.received`) but the credential names a
     * single campaign. Without it one hook's URL fired every enabled inbound-triggered campaign in the
     * organization — which contradicted the endpoint's own contract and multiplied what a leaked URL could do.
     *
     * Deliberately an explicit input rather than something read out of the payload: several events legitimately
     * carry an unrelated `campaignId` (a score change carries the campaign that awarded the points), and
     * inferring from that would silently narrow dispatches nobody meant to narrow.
     */
    restrictToCampaignId?: string | null;
}, deps: DispatchDeps): Promise<DispatchResult> {
    const result: DispatchResult = { started: 0, skippedByAudience: 0, skippedByGuard: 0, duplicates: 0 };
    const dispatchDepth = input.dispatchDepth ?? 0;
    // Derived from the delivered payload rather than taken from the job, so a queue redelivery and a
    // repeated emission of the same fact both arrive at the same key.
    const occurrenceKey = occurrenceKeyFor(input.eventId, deps.scope, input.eventPayload);
    const transitionId = typeof input.eventPayload.transitionId === 'string' && input.eventPayload.transitionId.trim()
        ? input.eventPayload.transitionId.trim()
        : occurrenceKey;
    try {
        const { claimIdempotencyKey, eventIdempotencyKey } = await import("./idempotency.js");
        const eventClaim = await claimIdempotencyKey(deps.em, deps.scope, {
            key: eventIdempotencyKey(input.eventId, transitionId),
            kind: 'event',
            reason: 'event_retry',
            now: deps.now,
        });
        if (!eventClaim.claimed) {
            return { started: 0, skippedByAudience: 0, skippedByGuard: 0, duplicates: 1 };
        }
    }
    catch {
        // A trimmed test manager without the v0.11 table must still dispatch; production migrations create it.
    }
    const allCandidates = await findCampaignsForEvent(deps.em, input.eventId, deps.scope);
    const scoped = input.restrictToCampaignId
        ? allCandidates.filter((entry) => entry.campaign.id === input.restrictToCampaignId)
        : allCandidates;
    const candidates = scoped.filter((entry) => dealTriggerFiltersMatch(readDealTriggerFilters(entry.trigger.sweepParams), input.triggerContext));
    if (!candidates.length)
        return result;
    // Loaded once for the whole dispatch: every campaign reacting to this event sees the same ladder and the
    // same segment definitions.
    const tierThresholds = await loadTierThresholds(deps.container, deps.scope);
    const segments = await loadSegmentDefinitions(deps.em, deps.scope);
    const subject = await buildSubjectDocument(deps.em, input.subjectEntityId, deps.scope, input.triggerContext, deps.now, { tierThresholds, segments });
    for (const { campaign } of candidates) {
        try {
            const started = await startCampaignForSubject(campaign, {
                subject,
                subjectEntityId: input.subjectEntityId,
                triggerEventId: input.eventId,
                triggerContext: input.triggerContext,
                dispatchDepth: dispatchDepth + 1,
                reentryPolicy: resolveReentryPolicy(readDefinition(campaign).reentryPolicy as CampaignReentry | undefined, { kind: 'unlimited' }),
                occurrenceKey,
            }, deps);
            if (started === 'started')
                result.started += 1;
            else if (started === 'audience')
                result.skippedByAudience += 1;
            else if (started === 'duplicate')
                result.duplicates += 1;
            else
                result.skippedByGuard += 1;
        }
        catch (error) {
            deps.logger.error('[internal] marketing campaign dispatch failed', {
                campaignId: campaign.id,
                eventId: input.eventId,
                error: error instanceof Error ? error.message : String(error),
            });
            reportError(error, {
                module: 'marketing_automation',
                code: 'marketing_automation.dispatch_failed',
                attributes: { campaignId: campaign.id, eventId: input.eventId },
            });
            await recordDeadLetter(deps.em, {
                source: 'dispatch',
                error,
                payload: input.eventPayload,
                eventId: input.eventId,
                campaignId: campaign.id,
                tenantId: deps.scope.tenantId,
                organizationId: deps.scope.organizationId,
            });
        }
    }
    return result;
}
/** Continues a parked run. Returns `skipped` when another worker already owns it. */
export async function resumeRun(runId: string, jobDeps: DispatchDeps): Promise<'completed' | 'waiting' | 'retrying' | 'dead' | 'skipped'> {
    // Before the claim, which is the write that must carry a current `claimed_at`.
    const deps = atCurrentTime(jobDeps);
    const claimToken = await claimRun(deps.em, runId, deps.scope, deps.now);
    if (!claimToken)
        return 'skipped';
    const run = await findOneWithDecryption(deps.em, MarketingCampaignRun, {
        id: runId,
        tenantId: deps.scope.tenantId,
        organizationId: deps.scope.organizationId,
    }, undefined, deps.scope);
    if (!run)
        return 'skipped';
    const campaign = await findOneWithDecryption(deps.em, MarketingCampaign, {
        id: run.campaignId,
        tenantId: deps.scope.tenantId,
        organizationId: deps.scope.organizationId,
        deletedAt: null,
    }, undefined, { tenantId: deps.scope.tenantId, organizationId: deps.scope.organizationId });
    // Disabling a campaign is expected to stop it, including for customers already parked inside
    // it. Without this check a disabled campaign keeps delivering to everybody mid-journey.
    if (!campaign || !campaign.isEnabled) {
        await applyTransition(deps.em, runId, deps.scope, claimToken, {
            kind: 'completed',
            stepLog: [
                ...(run.stepLog as unknown as StepOutcome[]),
                { stepId: '-', type: '-', status: 'skipped', at: deps.now.toISOString(), detail: 'campaign disabled or removed' },
            ],
            context: mergeRunContext(run),
        }, deps.now);
        return 'completed';
    }
    const definition = readDefinition(campaign);
    const context = mergeRunContext(run);
    if (campaign.mode === 'broadcast') {
        const parsed = broadcastConfigSchema.safeParse(campaign.broadcastConfig ?? {});
        if (parsed.success && parsed.data.abTest?.winnerVariantId && context.broadcastBucket === 'holdout') {
            context.broadcastVariantId = parsed.data.abTest.winnerVariantId;
            context.broadcastBucket = 'winner';
        }
    }
    return persist(deps, { id: run.id, campaignId: run.campaignId, subjectEntityId: run.subjectEntityId ?? null, attempts: run.attempts }, claimToken, definition.steps, await policyFor(deps, campaign, definition), {
        currentStepIndex: run.currentStepIndex,
        currentStepId: run.currentStepId ?? null,
        stepLog: run.stepLog as unknown as StepOutcome[],
        context,
    }, {
        expression: definition.exit,
        startedAt: run.startedAt,
        pauseOnOpenDeal: definition.exitCriteria?.pauseOnOpenDeal === true,
    });
}
