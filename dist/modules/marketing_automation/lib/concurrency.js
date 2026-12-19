import { AdvisoryLockUnavailableError, withAdvisoryXactLock, } from "@open-mercato/shared/lib/db/advisoryLock";
import { isTransientLockDbError } from "@open-mercato/shared/lib/db/pg-errors";
import { markPrimarySticky, runOnPrimary } from "@open-mercato/shared/lib/db/read-routing";
/**
 * Serializes a critical section on a business key.
 *
 * Production EntityManagers talk to Postgres, so the native Open Mercato
 * `withAdvisoryXactLock` is the lock. Unit tests hand in a fake manager with no
 * `fork()`, and those run under a process-local mutex plus `em.transactional`
 * so the same functions stay unit-testable without a database.
 */
const mutexTails = new Map();
export async function withProcessMutex(key, fn) {
    const previous = mutexTails.get(key) ?? Promise.resolve();
    let release = () => undefined;
    const current = new Promise((resolve) => {
        release = resolve;
    });
    mutexTails.set(key, previous.then(() => current));
    await previous;
    try {
        return await fn();
    }
    finally {
        release();
        if (mutexTails.get(key) === current)
            mutexTails.delete(key);
    }
}
function canUseAdvisoryLock(em) {
    return typeof em.fork === 'function'
        && process.env.MARKETING_AUTOMATION_DISABLE_ADVISORY_LOCK !== '1';
}
export async function withMarketingXactLock(em, key, fn) {
    if (canUseAdvisoryLock(em)) {
        try {
            return await withAdvisoryXactLock(em, key, fn);
        }
        catch (error) {
            if (error instanceof AdvisoryLockUnavailableError || isTransientLockDbError(error))
                throw error;
            throw error;
        }
    }
    return withProcessMutex(key, async () => {
        if (typeof em.transactional === 'function') {
            return em.transactional((tx) => fn(tx));
        }
        return fn(em);
    });
}
export async function withPrimaryRead(fn) {
    return runOnPrimary(async () => {
        const value = await fn();
        markPrimarySticky();
        return value;
    });
}
export { AdvisoryLockUnavailableError, isTransientLockDbError, markPrimarySticky, runOnPrimary };
