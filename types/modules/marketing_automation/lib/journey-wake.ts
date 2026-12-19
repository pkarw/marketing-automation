import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingCampaignRun } from "../data/entities.js";
import { findTrigger } from "./trigger-catalog.js";
import { matchWaitingRunById, matchWaitingRuns } from "./run-waits.js";
import { enqueueResume } from "./queue.js";
/**
 * Wake parked runs when an event they named arrives, and nudge runs whose exit condition
 * might now be true so the next pass can leave before the wait ends.
 *
 * Both probes are indexed. A scope with nothing waiting pays for the probe and nothing else.
 */
export async function wakeRunsForEvent(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, eventId: string, payload: Record<string, unknown>): Promise<void> {
    const waiting = await em.execute<Array<{
        waiting: number;
    }>>(`select 1 as waiting from marketing_run_waits
      where tenant_id = ? and organization_id = ? and event_id = ? and status = 'waiting'
      limit 1`, [scope.tenantId, scope.organizationId, eventId]);
    const exitCandidates = await em.execute<Array<{
        waiting: number;
    }>>(`select 1 as waiting from marketing_campaigns
      where tenant_id = ? and organization_id = ? and deleted_at is null and is_enabled = true
        and jsonb_exists(definition, 'exit')
      limit 1`, [scope.tenantId, scope.organizationId]);
    if (waiting.length === 0 && exitCandidates.length === 0)
        return;
    let subjectEntityId = readId(payload.entityId) ?? readId(payload.customerId) ?? readId(payload.subjectEntityId);
    if (!subjectEntityId) {
        const trigger = findTrigger(eventId);
        if (trigger) {
            const built = await trigger.build(payload, em, scope);
            subjectEntityId = built.subjectEntityId;
        }
    }
    if (!subjectEntityId)
        return;
    const now = new Date();
    const matched = await matchWaitingRuns(em, scope, eventId, subjectEntityId, now);
    const exitRuns = exitCandidates.length === 0
        ? []
        : await findWithDecryption(em, MarketingCampaignRun, {
            ...scope,
            subjectEntityId,
            status: 'waiting',
        }, { fields: ['id'] }, scope);
    const runIds = new Set([...matched, ...exitRuns.map((row) => row.id)]);
    if (runIds.size === 0)
        return;
    const waitingRuns = await findWithDecryption(em, MarketingCampaignRun, {
        ...scope,
        id: { $in: [...runIds] },
        status: 'waiting',
    }, undefined, scope);
    for (const run of waitingRuns)
        run.resumeAt = now;
    if (waitingRuns.length > 0)
        await em.flush();
    for (const runId of runIds)
        await enqueueResume(runId, scope, 0);
}
/** Opens, clicks and survey answers name the run directly. */
export async function wakeRunForSignal(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, runId: string, eventId: string): Promise<void> {
    const matched = await matchWaitingRunById(em, scope, runId, eventId, new Date());
    if (!matched)
        return;
    const run = await findOneWithDecryption(em, MarketingCampaignRun, { ...scope, id: runId, status: 'waiting' }, undefined, scope);
    if (run) {
        run.resumeAt = new Date();
        await em.flush();
    }
    await enqueueResume(runId, scope, 0);
}
function readId(value: unknown): string | null {
    return typeof value === 'string' && value.trim() ? value.trim() : null;
}
