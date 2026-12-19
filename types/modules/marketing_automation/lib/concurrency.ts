import type { EntityManager } from "@mikro-orm/postgresql";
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
const mutexTails = new Map<string, Promise<void>>();
export async function withProcessMutex<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = mutexTails.get(key) ?? Promise.resolve();
    let release: () => void = () => undefined;
    const current = new Promise<void>((resolve) => {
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
function canUseAdvisoryLock(em: EntityManager): boolean {
    return typeof (em as {
        fork?: unknown;
    }).fork === 'function'
        && process.env.MARKETING_AUTOMATION_DISABLE_ADVISORY_LOCK !== '1';
}
export async function withMarketingXactLock<T>(em: EntityManager, key: string, fn: (txEm: EntityManager) => Promise<T>): Promise<T> {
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
            return em.transactional((tx) => fn(tx as EntityManager));
        }
        return fn(em);
    });
}
export async function withPrimaryRead<T>(fn: () => Promise<T>): Promise<T> {
    return runOnPrimary(async () => {
        const value = await fn();
        markPrimarySticky();
        return value;
    });
}
export { AdvisoryLockUnavailableError, isTransientLockDbError, markPrimarySticky, runOnPrimary };
