import { createModuleQueue } from "@open-mercato/queue";
import { MARKETING_DISPATCH_QUEUE, MARKETING_RESUME_QUEUE, MARKETING_SCORE_RULES_QUEUE, MARKETING_SEGMENT_ACTION_QUEUE, MARKETING_SWEEP_QUEUE, } from "./queues.js";
// Queues are created lazily and cached: constructing one opens a Redis connection under the
// async strategy, and a module-load-time connection would be opened by every process that
// merely imports this file, including the CLI.
let dispatchQueue = null;
let resumeQueue = null;
let sweepQueue = null;
let segmentActionQueue = null;
let scoreRulesQueue = null;
export function getDispatchQueue() {
    dispatchQueue ??= createModuleQueue(MARKETING_DISPATCH_QUEUE, { concurrency: 8 });
    return dispatchQueue;
}
export function getResumeQueue() {
    resumeQueue ??= createModuleQueue(MARKETING_RESUME_QUEUE, { concurrency: 5 });
    return resumeQueue;
}
export function getSweepQueue() {
    sweepQueue ??= createModuleQueue(MARKETING_SWEEP_QUEUE, { concurrency: 1 });
    return sweepQueue;
}
export function getSegmentActionQueue() {
    // One at a time: a bulk action over a segment is a long write, and running several concurrently against
    // the same customers is how a frequency cap gets tested in production.
    segmentActionQueue ??= createModuleQueue(MARKETING_SEGMENT_ACTION_QUEUE, { concurrency: 1 });
    return segmentActionQueue;
}
export function getScoreRulesQueue() {
    // One at a time: two passes over the same customers would only race each other for the same entries.
    scoreRulesQueue ??= createModuleQueue(MARKETING_SCORE_RULES_QUEUE, { concurrency: 1 });
    return scoreRulesQueue;
}
export async function enqueueScoreRulesRecompute(scope) {
    await getScoreRulesQueue().enqueue({ scope });
}
export async function enqueueSegmentAction(job) {
    await getSegmentActionQueue().enqueue(job);
}
export async function enqueueSweep(scope) {
    await getSweepQueue().enqueue({ scope });
}
export async function enqueueDispatch(job) {
    await getDispatchQueue().enqueue(job);
}
export async function enqueueResume(runId, scope, delayMs) {
    await getResumeQueue().enqueue({ runId, scope }, { delayMs });
}
