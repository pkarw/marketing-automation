import { createHash, randomUUID } from "node:crypto";
import type { EntityManager } from "@mikro-orm/postgresql";
import { MarketingCampaignRun, MarketingDispatchDeadLetter } from "../data/entities.js";
import type { StepLogEntry } from "./engine/types.js";
import type { MarketingScope } from "./scope.js";
export const RUN_LEASE_MS = 15 * 60 * 1000;
export const MAX_RUN_ATTEMPTS = 5;
export const OCCURRENCE_KEY_TTL_MS = 6 * 60 * 60 * 1000;
function canonicalize(value: unknown): unknown {
    if (Array.isArray(value))
        return value.map(canonicalize);
    if (value && typeof value === 'object' && !(value instanceof Date)) {
        const out: Record<string, unknown> = {};
        for (const key of Object.keys(value as Record<string, unknown>).sort()) {
            out[key] = canonicalize((value as Record<string, unknown>)[key]);
        }
        return out;
    }
    return value;
}
/**
 * Deterministic event delivery idempotency key derived from canonicalized scope + payload.
 */
export function computeOccurrenceKey(scope: MarketingScope, eventId: string, payload: Record<string, unknown>): string {
    const canonical = JSON.stringify(canonicalize({
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        eventId,
        payload,
    }));
    return createHash('sha256').update(canonical).digest('hex');
}
export function computeRetryBackoffMs(attempts: number): number {
    const minutes = Math.min(5 * Math.pow(2, Math.max(0, attempts - 1)), 120);
    return minutes * 60 * 1000;
}
/**
 * Inserts a new campaign run on a FORKED EntityManager so a unique-index
 * duplicate (occurrence_key or active subject run) returns null without poisoning
 * the caller's unit-of-work.
 */
export async function createRunIdempotent(em: EntityManager, scope: MarketingScope, input: {
    campaignId: string;
    subjectEntityId: string | null;
    triggerEventId: string;
    occurrenceKey: string | null;
    variantChoices: Record<string, string> | null;
    context: Record<string, unknown>;
    triggerContext?: Record<string, unknown> | null;
}): Promise<MarketingCampaignRun | null> {
    const forked = em.fork();
    const now = new Date();
    const run = forked.create(MarketingCampaignRun, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        campaignId: input.campaignId,
        subjectEntityId: input.subjectEntityId,
        triggerEventId: input.triggerEventId,
        occurrenceKey: input.occurrenceKey,
        variantChoices: input.variantChoices,
        context: input.context,
        triggerContext: input.triggerContext ?? null,
        currentStepIndex: 0,
        currentStepId: null,
        stepLog: [],
        status: 'running',
        attempts: 0,
        startedAt: now,
        createdAt: now,
        updatedAt: now,
    });
    try {
        await forked.persist(run).flush();
        return run;
    }
    catch (error) {
        const code = (error as {
            code?: string;
            cause?: {
                code?: string;
            };
        })?.code ?? (error as {
            cause?: {
                code?: string;
            };
        })?.cause?.code;
        if (code === '23505') {
            return null;
        }
        throw error;
    }
}
/**
 * Atomically claims a run under a 15-minute lease using a single conditional UPDATE.
 */
export async function claimRun(em: EntityManager, scope: MarketingScope, runId: string, now = new Date()): Promise<{
    claimToken: string;
} | null> {
    const claimToken = randomUUID();
    const leaseCutoff = new Date(now.getTime() - RUN_LEASE_MS);
    const rows = (await em.getConnection().execute(`update marketing_campaign_runs
     set status = 'claimed',
         claimed_at = ?,
         claim_token = ?,
         updated_at = ?
     where id = ?
       and tenant_id = ?
       and organization_id = ?
       and (
         status in ('running', 'waiting')
         or (status = 'claimed' and claimed_at < ?)
       )
     returning id`, [now, claimToken, now, runId, scope.tenantId, scope.organizationId, leaseCutoff])) as Array<{
        id: string;
    }>;
    return rows.length > 0 ? { claimToken } : null;
}
export async function completeClaimedRun(em: EntityManager, scope: MarketingScope, runId: string, claimToken: string, nextStepIndex: number, log: StepLogEntry[], now = new Date()): Promise<boolean> {
    const rows = (await em.getConnection().execute(`update marketing_campaign_runs
     set status = 'completed',
         current_step_index = ?,
         current_step_id = null,
         step_log = ?::jsonb,
         resume_at = null,
         claimed_at = null,
         claim_token = null,
         completed_at = ?,
         updated_at = ?
     where id = ? and tenant_id = ? and organization_id = ? and claim_token = ?
     returning id`, [nextStepIndex, JSON.stringify(log), now, now, runId, scope.tenantId, scope.organizationId, claimToken])) as Array<{
        id: string;
    }>;
    return rows.length > 0;
}
export async function parkClaimedRun(em: EntityManager, scope: MarketingScope, runId: string, claimToken: string, nextStepIndex: number, nextStepId: string | null, resumeAt: Date, log: StepLogEntry[], now = new Date()): Promise<boolean> {
    const rows = (await em.getConnection().execute(`update marketing_campaign_runs
     set status = 'waiting',
         current_step_index = ?,
         current_step_id = ?,
         step_log = ?::jsonb,
         resume_at = ?,
         claimed_at = null,
         claim_token = null,
         updated_at = ?
     where id = ? and tenant_id = ? and organization_id = ? and claim_token = ?
     returning id`, [nextStepIndex, nextStepId, JSON.stringify(log), resumeAt, now, runId, scope.tenantId, scope.organizationId, claimToken])) as Array<{
        id: string;
    }>;
    return rows.length > 0;
}
export async function failClaimedRun(em: EntityManager, scope: MarketingScope, runId: string, claimToken: string, attemptsSoFar: number, error: string, log: StepLogEntry[], now = new Date()): Promise<{
    status: 'waiting' | 'dead';
    nextRetryAt: Date | null;
}> {
    const nextAttempts = attemptsSoFar + 1;
    const isDead = nextAttempts >= MAX_RUN_ATTEMPTS;
    const nextRetryAt = isDead ? null : new Date(now.getTime() + computeRetryBackoffMs(nextAttempts));
    const status: 'waiting' | 'dead' = isDead ? 'dead' : 'waiting';
    await em.getConnection().execute(`update marketing_campaign_runs
     set status = ?,
         attempts = ?,
         last_error = ?,
         next_retry_at = ?,
         resume_at = ?,
         step_log = ?::jsonb,
         claimed_at = null,
         claim_token = null,
         updated_at = ?
     where id = ? and tenant_id = ? and organization_id = ? and claim_token = ?`, [status, nextAttempts, error, nextRetryAt, nextRetryAt, JSON.stringify(log), now, runId, scope.tenantId, scope.organizationId, claimToken]);
    return { status, nextRetryAt };
}
/**
 * Releases expired event occurrence keys (older than 6h) while preserving
 * durable `claim:` keys from row sweep sources.
 */
export async function expireOccurrenceKeys(em: EntityManager, scope: MarketingScope, now = new Date()): Promise<void> {
    const cutoff = new Date(now.getTime() - OCCURRENCE_KEY_TTL_MS);
    await em.getConnection().execute(`update marketing_campaign_runs
     set occurrence_key = null
     where tenant_id = ?
       and organization_id = ?
       and occurrence_key is not null
       and occurrence_key not like 'claim:%'
       and started_at < ?`, [scope.tenantId, scope.organizationId, cutoff]);
}
export async function recordDeadLetter(em: EntityManager, input: {
    tenantId?: string | null;
    organizationId?: string | null;
    source: 'dispatch' | 'resume';
    eventId?: string | null;
    campaignId?: string | null;
    payload: Record<string, unknown>;
    error: string;
}): Promise<void> {
    const forked = em.fork();
    const now = new Date();
    const row = forked.create(MarketingDispatchDeadLetter, {
        tenantId: input.tenantId ?? null,
        organizationId: input.organizationId ?? null,
        source: input.source,
        eventId: input.eventId ?? null,
        campaignId: input.campaignId ?? null,
        payload: input.payload,
        error: input.error,
        createdAt: now,
        updatedAt: now,
    });
    await forked.persist(row).flush();
}
