import { UniqueConstraintViolationException } from "@mikro-orm/core";
import { MarketingRunWait } from "../data/entities.js";
import { claimWaitStatus } from "./engine/wait-claim.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export async function armRunWait(em, scope, input) {
    const existing = await findOneWithDecryption(em, MarketingRunWait, { ...scope, runId: input.runId, stepId: input.stepId }, undefined, scope);
    if (existing)
        return;
    const row = em.create(MarketingRunWait, {
        ...scope,
        runId: input.runId,
        campaignId: input.campaignId,
        subjectEntityId: input.subjectEntityId,
        eventId: input.eventId,
        stepId: input.stepId,
        timeoutAt: input.timeoutAt,
        status: 'waiting',
    });
    try {
        em.persist(row);
        await em.flush();
    }
    catch (error) {
        // The unique index lost a race with another arm. The row is there; that is the whole point.
        if (!(error instanceof UniqueConstraintViolationException))
            throw error;
    }
}
export async function decideRunWait(em, scope, runId, stepId, now) {
    const row = await findOneWithDecryption(em, MarketingRunWait, { ...scope, runId, stepId }, undefined, scope);
    if (!row)
        return 'pending';
    if (row.status === 'matched')
        return 'matched';
    if (row.status === 'timed_out')
        return 'timeout';
    if (row.timeoutAt.getTime() > now.getTime())
        return 'pending';
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const affected = await em.nativeUpdate(MarketingRunWait, { id: row.id, ...scope, status: 'waiting' }, { status: 'timed_out' });
    if (affected === 1)
        return 'timeout';
    const latest = await findOneWithDecryption(em, MarketingRunWait, { id: row.id, ...scope }, undefined, scope);
    return latest?.status === 'matched' ? 'matched' : 'timeout';
}
/**
 * Mark every still-waiting row for this event and subject as matched.
 *
 * The predicate is `status = 'waiting'`, the same rule as `claimWaitStatus`: a timeout that
 * landed first keeps the row, and this update changes nothing.
 */
export async function matchWaitingRuns(em, scope, eventId, subjectEntityId, now) {
    const rows = await findWithDecryption(em, MarketingRunWait, {
        ...scope,
        eventId,
        subjectEntityId,
        status: 'waiting',
        timeoutAt: { $gt: now },
    }, undefined, scope);
    const runIds = [];
    for (const row of rows) {
        const next = claimWaitStatus(row.status, 'matched');
        if (next !== 'matched')
            continue;
        // om-decryption-exempt: non-PII atomic write on a non-encrypted table
        const affected = await em.nativeUpdate(MarketingRunWait, { id: row.id, ...scope, status: 'waiting' }, { status: 'matched' });
        if (affected === 1)
            runIds.push(row.runId);
    }
    return runIds;
}
export async function matchWaitingRunById(em, scope, runId, eventId, now) {
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    const affected = await em.nativeUpdate(MarketingRunWait, { ...scope, runId, eventId, status: 'waiting', timeoutAt: { $gt: now } }, { status: 'matched' });
    return affected > 0;
}
