import { UniqueConstraintViolationException } from "@mikro-orm/core";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingSurveyPrompt } from "../data/entities.js";
/**
 * Net Promoter Score: one question, an answer between 0 and 10.
 *
 * The scale is fixed at 0–10 because that IS the definition — a "NPS" on a different scale is not
 * comparable with anybody else's, which is the only reason to use the metric rather than inventing one.
 */
export const NPS_MIN_SCORE = 0;
export const NPS_MAX_SCORE = 10;
export function npsBand(score) {
    if (score <= 6)
        return 'detractor';
    if (score <= 8)
        return 'passive';
    return 'promoter';
}
/**
 * Whether this is a real answer.
 *
 * The explicit rejections matter more than the range check: `Number(null)`, `Number('')` and
 * `Number(false)` are all 0, which is a valid NPS score — the WORST one. Without these guards a missing
 * answer would be recorded as the strongest possible complaint, and it would look like data.
 */
export function isValidNpsScore(value) {
    if (value === null || value === undefined || value === '' || typeof value === 'boolean')
        return false;
    if (typeof value !== 'number' && typeof value !== 'string')
        return false;
    const score = Number(value);
    return Number.isInteger(score) && score >= NPS_MIN_SCORE && score <= NPS_MAX_SCORE;
}
export async function recordSurveyAsked(em, input) {
    const fork = em.fork();
    const prompt = fork.create(MarketingSurveyPrompt, {
        tenantId: input.scope.tenantId,
        organizationId: input.scope.organizationId,
        subjectEntityId: input.subjectEntityId,
        campaignId: input.campaignId,
        runId: input.runId,
        stepId: input.stepId,
        question: input.question,
        score: null,
        comment: null,
        askedAt: input.now,
        answeredAt: null,
    });
    try {
        fork.persist(prompt);
        await fork.flush();
        return { asked: true, alreadySent: false, promptId: prompt.id };
    }
    catch (error) {
        if (!(error instanceof UniqueConstraintViolationException))
            throw error;
        /**
         * The row is already there, and the question is whether the MESSAGE went with it.
         *
         * A redelivery after a successful send must not send again; a retry after a failed one must. Those were
         * indistinguishable while the row's existence was the whole record, so a transport hiccup silently
         * cancelled the survey.
         */
        const existing = await findOneWithDecryption(em.fork(), MarketingSurveyPrompt, {
            tenantId: input.scope.tenantId,
            organizationId: input.scope.organizationId,
            runId: input.runId,
            stepId: input.stepId,
        }, undefined, input.scope);
        return { asked: false, alreadySent: Boolean(existing?.sentAt), promptId: existing?.id ?? null };
    }
}
/** Marks the prompt as sent, once the transport has accepted it. */
export async function markSurveySent(em, scope, promptId, now) {
    const prompt = await findOneWithDecryption(em, MarketingSurveyPrompt, { id: promptId, ...scope }, undefined, scope);
    if (!prompt)
        return;
    prompt.sentAt = now;
    await em.flush();
}
/**
 * Records an answer, or a change of mind.
 *
 * A second answer OVERWRITES the first rather than being refused. Somebody who clicks 3 and then 8 has told
 * us 8, and a survey that keeps the first click is measuring reflexes rather than opinion. The change is
 * visible because `answeredAt` moves.
 */
export async function recordSurveyAnswer(em, input) {
    const prompt = await findOneWithDecryption(em, MarketingSurveyPrompt, {
        tenantId: input.scope.tenantId,
        organizationId: input.scope.organizationId,
        runId: input.runId,
        stepId: input.stepId,
    }, undefined, input.scope);
    if (!prompt)
        return 'unknown_prompt';
    const changed = prompt.score !== null && prompt.score !== input.score;
    prompt.score = input.score;
    if (input.comment !== undefined)
        prompt.comment = input.comment;
    prompt.answeredAt = input.now;
    await em.flush();
    const { wakeRunForSignal } = await import("./journey-wake.js");
    await wakeRunForSignal(em, input.scope, input.runId, 'marketing_automation.survey.answered').catch(() => undefined);
    return changed ? 'changed' : 'recorded';
}
/**
 * The subject's most recent NPS answer.
 *
 * Latest rather than average: NPS is a snapshot of how somebody feels now, and averaging a customer's own
 * history would make an old bad experience permanently outweigh a recent good one.
 */
export async function loadLatestNps(em, subjectEntityId, scope) {
    const rows = await findWithDecryption(em, MarketingSurveyPrompt, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        subjectEntityId,
        score: { $ne: null },
    }, { orderBy: { answeredAt: 'DESC' }, limit: 1 }, scope);
    const latest = rows[0];
    if (!latest || latest.score === null || latest.score === undefined)
        return null;
    return {
        score: latest.score,
        answeredAt: (latest.answeredAt ?? latest.askedAt).toISOString(),
    };
}
