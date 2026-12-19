import { MarketingCampaignRevision, MarketingCampaignTrigger } from "../data/entities.js";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
/**
 * How many versions to keep per campaign.
 *
 * Enough to cover the useful case — "put back what it was this morning" — without turning an
 * often-edited campaign into an unbounded pile of jsonb. The oldest are pruned on write rather than by a
 * job, because a job that does not run leaves the table growing and nobody notices.
 */
export const MAX_REVISIONS_PER_CAMPAIGN = 30;
function serializeTriggers(triggers) {
    return triggers.map((trigger) => (trigger.kind === 'schedule'
        ? {
            kind: 'schedule',
            scheduleValue: trigger.scheduleValue ?? null,
            reentryAfterDays: trigger.reentryAfterDays ?? null,
            sweepSource: trigger.sweepSource ?? null,
            sweepParams: trigger.sweepParams ?? null,
        }
        : {
            kind: 'event',
            eventId: trigger.eventId ?? null,
            ...(trigger.sweepParams && Object.keys(trigger.sweepParams).length > 0
                ? { filters: trigger.sweepParams }
                : {}),
        }));
}
/**
 * Writes the revision for a save that has already committed.
 *
 * Never throws into the caller: a save that succeeded must not be reported as failed because its history
 * entry could not be written. The consequence of a lost revision is a gap in a list; the consequence of a
 * rolled-back save is an author's work.
 */
export async function recordRevision(em, scope, input, onError) {
    try {
        const triggers = await findWithDecryption(em, MarketingCampaignTrigger, { campaignId: input.campaignId, ...scope }, undefined, scope);
        const latest = await findWithDecryption(em, MarketingCampaignRevision, { campaignId: input.campaignId, ...scope }, { orderBy: { version: 'DESC' }, limit: 1 }, scope);
        const version = (latest[0]?.version ?? 0) + 1;
        const revision = em.create(MarketingCampaignRevision, {
            ...scope,
            campaignId: input.campaignId,
            version,
            name: input.name,
            definition: input.definition,
            triggers: serializeTriggers(triggers),
            actorId: input.actorId ?? null,
            note: input.note,
        });
        em.persist(revision);
        // Pruned in the same flush, so the cap holds even if nothing else ever runs.
        const surplus = await findWithDecryption(em, MarketingCampaignRevision, { campaignId: input.campaignId, ...scope }, { orderBy: { version: 'DESC' }, offset: MAX_REVISIONS_PER_CAMPAIGN - 1 }, scope);
        for (const old of surplus)
            em.remove(old);
        await em.flush();
        return version;
    }
    catch (error) {
        onError?.(error);
        return null;
    }
}
function countSteps(definition) {
    if (!definition || typeof definition !== 'object')
        return 0;
    const steps = definition.steps;
    return Array.isArray(steps) ? steps.length : 0;
}
export async function listRevisions(em, scope, campaignId, limit = MAX_REVISIONS_PER_CAMPAIGN) {
    const rows = await findWithDecryption(em, MarketingCampaignRevision, { campaignId, ...scope }, { orderBy: { version: 'DESC' }, limit }, scope);
    return rows.map((row) => ({
        version: row.version,
        name: row.name,
        note: row.note,
        actorId: row.actorId ?? null,
        createdAt: row.createdAt.toISOString(),
        // Counted here rather than in the browser: a list of thirty definitions is a lot of jsonb to ship so a
        // screen can print two numbers.
        stepCount: countSteps(row.definition),
        triggerCount: Array.isArray(row.triggers) ? row.triggers.length : 0,
    }));
}
export async function readRevision(em, scope, campaignId, version) {
    return findOneWithDecryption(em, MarketingCampaignRevision, { campaignId, version, ...scope }, undefined, scope);
}
