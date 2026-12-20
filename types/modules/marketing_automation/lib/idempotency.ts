import type { EntityManager } from "@mikro-orm/postgresql";
import { UniqueConstraintViolationException } from "@mikro-orm/core";
import { findAndCountWithDecryption, findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingIdempotencyKey } from "../data/entities.js";
import { withMarketingXactLock } from "./concurrency.js";
export const IDEMPOTENCY_TTL_DAYS = 30;
export type IdempotencyScope = {
    tenantId: string;
    organizationId: string;
};
export type IdempotencyClaim = {
    claimed: boolean;
    key: string;
    existingId: string | null;
};
export function sendIdempotencyKey(runId: string, stepId: string, attemptEpoch: string | number): string {
    return `send:${runId}:${stepId}:${attemptEpoch}`;
}
export function eventIdempotencyKey(eventName: string, transitionOrEventId: string): string {
    return `event:${eventName}:${transitionOrEventId}`;
}
export function replayIdempotencyKey(deadLetterId: string): string {
    return `replay:${deadLetterId}`;
}
function expiresAt(now: Date): Date {
    return new Date(now.getTime() + IDEMPOTENCY_TTL_DAYS * 86400000);
}
/**
 * Claims an exactly-once key inside the caller's transaction.
 *
 * A unique violation means another worker already claimed the same send or event. The caller
 * must skip the side effect rather than retry it.
 */
export async function claimIdempotencyKey(em: EntityManager, scope: IdempotencyScope, input: {
    key: string;
    kind: 'send' | 'event' | 'replay';
    campaignId?: string | null;
    runId?: string | null;
    stepId?: string | null;
    subjectEntityId?: string | null;
    reason?: string | null;
    now?: Date;
}): Promise<IdempotencyClaim> {
    const now = input.now ?? new Date();
    return withMarketingXactLock(em, `idempotency:${scope.tenantId}:${scope.organizationId}:${input.key}`, async (tx) => {
        const existing = await findOneWithDecryption(tx, MarketingIdempotencyKey, { ...scope, idempotencyKey: input.key }, undefined, scope);
        if (existing && existing.expiresAt.getTime() > now.getTime()) {
            existing.blockedCount = (existing.blockedCount ?? 0) + 1;
            existing.lastBlockedAt = now;
            existing.lastBlockReason = input.reason ?? existing.lastBlockReason ?? 'duplicate';
            await tx.flush();
            return { claimed: false, key: input.key, existingId: existing.id };
        }
        if (existing)
            tx.remove(existing);
        const row = tx.create(MarketingIdempotencyKey, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            idempotencyKey: input.key,
            kind: input.kind,
            campaignId: input.campaignId ?? null,
            runId: input.runId ?? null,
            stepId: input.stepId ?? null,
            subjectEntityId: input.subjectEntityId ?? null,
            blockedCount: 0,
            lastBlockedAt: null,
            lastBlockReason: null,
            expiresAt: expiresAt(now),
        });
        try {
            tx.persist(row);
            await tx.flush();
            return { claimed: true, key: input.key, existingId: row.id };
        }
        catch (error) {
            if (error instanceof UniqueConstraintViolationException) {
                return { claimed: false, key: input.key, existingId: null };
            }
            throw error;
        }
    });
}
export async function listIdempotencyBlocks(em: EntityManager, scope: IdempotencyScope, options: {
    limit?: number;
    query?: string;
} = {}): Promise<Array<{
    id: string;
    key: string;
    kind: string;
    campaignId: string | null;
    runId: string | null;
    stepId: string | null;
    blockedCount: number;
    lastBlockedAt: string | null;
    lastBlockReason: string | null;
    createdAt: string;
    expiresAt: string;
}>> {
    const rows = await findWithDecryption(em, MarketingIdempotencyKey, { ...scope, blockedCount: { $gt: 0 } }, { orderBy: { lastBlockedAt: 'DESC' }, limit: Math.min(Math.max(options.limit ?? 50, 1), 200) }, scope);
    const query = options.query?.trim().toLowerCase();
    return rows
        .filter((row) => !query || row.idempotencyKey.toLowerCase().includes(query) || (row.campaignId ?? '').includes(query))
        .map((row) => ({
        id: row.id,
        key: row.idempotencyKey,
        kind: row.kind,
        campaignId: row.campaignId ?? null,
        runId: row.runId ?? null,
        stepId: row.stepId ?? null,
        blockedCount: row.blockedCount ?? 0,
        lastBlockedAt: row.lastBlockedAt?.toISOString() ?? null,
        lastBlockReason: row.lastBlockReason ?? null,
        createdAt: row.createdAt.toISOString(),
        expiresAt: row.expiresAt.toISOString(),
    }));
}
export async function idempotencyStats(em: EntityManager, scope: IdempotencyScope, now = new Date()): Promise<{
    blocked24h: number;
    blocked7d: number;
    retained: number;
    lastPrunedAt: string | null;
}> {
    const day = new Date(now.getTime() - 86400000);
    const week = new Date(now.getTime() - 7 * 86400000);
    const [rows] = await findAndCountWithDecryption(em, MarketingIdempotencyKey, { ...scope }, undefined, scope);
    const blocked24h = rows.filter((row) => (row.lastBlockedAt?.getTime() ?? 0) >= day.getTime()).reduce((sum, row) => sum + (row.blockedCount ?? 0), 0);
    const blocked7d = rows.filter((row) => (row.lastBlockedAt?.getTime() ?? 0) >= week.getTime()).reduce((sum, row) => sum + (row.blockedCount ?? 0), 0);
    return { blocked24h, blocked7d, retained: rows.length, lastPrunedAt: null };
}
export async function pruneIdempotencyKeys(em: EntityManager, scope: IdempotencyScope, now = new Date()): Promise<number> {
    const rows = await findWithDecryption(em, MarketingIdempotencyKey, { ...scope, expiresAt: { $lt: now } }, undefined, scope);
    for (const row of rows)
        em.remove(row);
    if (rows.length > 0)
        await em.flush();
    return rows.length;
}
