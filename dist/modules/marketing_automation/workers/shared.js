import { createLogger } from "@open-mercato/shared/lib/logger";
import { enqueueResume } from "../lib/queue.js";
export const logger = createLogger('marketing_automation');
export function readScope(payload) {
    const tenantId = typeof payload.scope?.tenantId === 'string' ? payload.scope.tenantId.trim() : '';
    const organizationId = typeof payload.scope?.organizationId === 'string' ? payload.scope.organizationId.trim() : '';
    if (!tenantId || !organizationId)
        return null;
    return { tenantId, organizationId };
}
export function buildDispatchDeps(ctx, scope) {
    const container = (ctx.container ?? { resolve: ctx.resolve });
    const rootEm = ctx.resolve('em');
    return {
        em: typeof rootEm.fork === 'function' ? rootEm.fork() : rootEm,
        container,
        logger,
        now: new Date(),
        /**
         * Read again at every per-subject boundary rather than frozen here.
         *
         * A sweep tick executes up to `MAX_ROWS_PER_TICK` candidates inline, so a single `Date` taken
         * when the job started is older than the claim lease long before the tick ends.
         */
        clock: () => new Date(),
        scope,
        // The delayed job is the fast path; the due-run scan is the safety net. Injected so the
        // engine never imports the queue and stays unit-testable.
        enqueueResume: (runId, delayMs) => enqueueResume(runId, scope, delayMs),
    };
}
