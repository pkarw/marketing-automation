import type { AwilixContainer } from "awilix";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { JobContext } from "@open-mercato/queue";
import { createLogger } from "@open-mercato/shared/lib/logger";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import type { DispatchDeps } from "../lib/dispatcher.js";
import { enqueueResume } from "../lib/queue.js";
import { recordDeadLetter } from "../lib/dead-letter.js";
import { claimIdempotencyKey } from "../lib/idempotency.js";
export const logger = createLogger('marketing_automation');
export type ResolverContainer = {
    resolve: <T = unknown>(name: string) => T;
};
export type HandlerContext = JobContext & ResolverContainer & {
    container?: ResolverContainer;
};
export type JobScope = {
    tenantId: string;
    organizationId: string;
};
export function readScope(payload: {
    scope?: {
        tenantId?: unknown;
        organizationId?: unknown;
    };
}): JobScope | null {
    const tenantId = typeof payload.scope?.tenantId === 'string' ? payload.scope.tenantId.trim() : '';
    const organizationId = typeof payload.scope?.organizationId === 'string' ? payload.scope.organizationId.trim() : '';
    if (!tenantId || !organizationId)
        return null;
    return { tenantId, organizationId };
}
export function buildDispatchDeps(ctx: HandlerContext, scope: JobScope): DispatchDeps {
    const container = (ctx.container ?? { resolve: ctx.resolve }) as unknown as AwilixContainer;
    const rootEm = ctx.resolve<EntityManager>('em');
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
function unwrapQueuedPayload(payload: unknown): Record<string, unknown> {
    if (!payload || typeof payload !== 'object')
        return {};
    const record = payload as Record<string, unknown>;
    if (record.payload && typeof record.payload === 'object')
        return record.payload as Record<string, unknown>;
    return record;
}
/**
 * Records a BullMQ/async job the queue abandoned without running the handler.
 *
 * Local in-process strategy never fires this hook; those failures still land in the
 * domain DLQ from the worker catch path. The callback is idempotent because the
 * queue reports abandonment at least once.
 */
export async function recordAbandonedMarketingJob(payload: unknown, info: {
    jobId?: string | null;
    reason?: string | null;
}, jobKind: string): Promise<void> {
    const inner = unwrapQueuedPayload(payload);
    const scope = readScope(inner);
    const container = await createRequestContainer();
    const rootEm = container.resolve<EntityManager>('em');
    const em = typeof rootEm.fork === 'function' ? rootEm.fork() : rootEm;
    if (scope && info.jobId) {
        const claim = await claimIdempotencyKey(em, scope, {
            key: `event:job.abandoned:${jobKind}:${info.jobId}`,
            kind: 'event',
            reason: 'abandoned_duplicate',
        });
        if (!claim.claimed)
            return;
    }
    await recordDeadLetter(em, {
        source: jobKind === 'resume' ? 'resume' : 'dispatch',
        error: new Error(info.reason ?? 'job abandoned'),
        payload: inner,
        eventId: typeof inner.eventId === 'string' ? inner.eventId : (info.jobId ?? null),
        campaignId: typeof inner.campaignId === 'string' ? inner.campaignId : null,
        tenantId: scope?.tenantId ?? null,
        organizationId: scope?.organizationId ?? null,
    });
}
