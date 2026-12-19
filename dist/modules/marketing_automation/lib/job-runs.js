import { MarketingJobRun } from "../data/entities.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/**
 * Records one execution around the work it describes.
 *
 * The row is written BEFORE the work starts, so a job that crashes hard — or is killed mid-flight — still
 * leaves a `running` row with a start time rather than no trace at all. That is the state worth being able
 * to see, and a log written only on success can never show it.
 *
 * A failure is recorded and then RE-THROWN: the queue's retry and dead-lettering are what they are, and
 * swallowing the error here to keep the log tidy would turn a failed job into a successful one.
 *
 * The terminal status is written by ID rather than through the managed entity, and that is not a style
 * choice: the work legitimately calls `em.clear()` — the referral claim does it to recover from a unique
 * violation — which detaches this row from the identity map, so a later `flush()` on it writes nothing at
 * all. Every such job stayed `running` forever, which is precisely the state this log exists to make
 * meaningful.
 */
export async function recordJobRun(em, scope, input, work) {
    let rowId = null;
    try {
        const row = em.create(MarketingJobRun, {
            ...scope,
            kind: input.kind,
            campaignId: input.campaignId ?? null,
            status: 'running',
        });
        em.persist(row);
        await em.flush();
        rowId = row.id;
    }
    catch {
        // Bookkeeping must never stop the job it describes.
        rowId = null;
    }
    const finish = async (data) => {
        if (!rowId)
            return;
        try {
            // om-decryption-exempt: non-PII atomic write on a non-encrypted table
            await em.nativeUpdate(MarketingJobRun, { id: rowId, ...scope }, data);
        }
        catch {
            // The work either succeeded or is about to be re-thrown; the log entry is not worth failing it for.
        }
    };
    try {
        const result = await work();
        await finish({ status: 'ok', finishedAt: new Date(), counters: result.counters ?? null });
        return result;
    }
    catch (error) {
        await finish({
            status: 'failed',
            finishedAt: new Date(),
            error: error instanceof Error ? error.message : String(error),
        });
        throw error;
    }
}
export async function listJobRuns(em, scope, options = {}) {
    const rows = await findWithDecryption(em, MarketingJobRun, { ...scope, ...(options.kind ? { kind: options.kind } : {}) }, { orderBy: { startedAt: 'DESC' }, limit: Math.min(Math.max(options.limit ?? 50, 1), 200) }, scope);
    return rows.map((row) => ({
        id: row.id,
        kind: row.kind,
        campaignId: row.campaignId ?? null,
        startedAt: row.startedAt.toISOString(),
        finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
        status: row.status,
        counters: row.counters ?? null,
        error: row.error ?? null,
    }));
}
/**
 * Removes job-run rows older than the retention window.
 *
 * Called by the same jobs that write them, for the reason the revision cap is enforced on write: a cleanup
 * job that is not scheduled is a table that grows until somebody notices.
 */
export const JOB_RUN_RETENTION_DAYS = 30;
export async function pruneJobRuns(em, scope, now, retentionDays = JOB_RUN_RETENTION_DAYS) {
    const cutoff = new Date(now.getTime() - retentionDays * 86400000);
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    return em.nativeDelete(MarketingJobRun, {
        ...scope,
        startedAt: { $lt: cutoff },
    });
}
