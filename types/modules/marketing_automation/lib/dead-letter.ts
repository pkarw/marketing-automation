import type { EntityManager } from "@mikro-orm/postgresql";
import { redactEmails, redactPayload } from "./redact.js";
import { findAndCountWithDecryption, findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingDispatchDeadLetter } from "../data/entities.js";
export const DEAD_LETTER_RETENTION_DAYS = 30;
export const REPLAY_ENVELOPE_TTL_DAYS = 14;
export type EnvelopeStatus = 'active' | 'expiring' | 'expired' | 'erased';
export function normalizeErrorCode(error: string): string {
    const value = error.toLowerCase();
    if (/\b429\b/.test(value) || value.includes('rate limit'))
        return '429';
    if (/\b401\b/.test(value) || value.includes('invalid api') || value.includes('unauthorized'))
        return '401';
    if (/\b503\b/.test(value) || value.includes('timeout'))
        return '503';
    if (/\b422\b/.test(value) || value.includes('unprocessable'))
        return '422';
    return 'unknown';
}
export function envelopeStatus(row: {
    encryptedReplayEnvelope?: string | null;
    envelopeExpiresAt?: Date | null;
    envelopeErasedReason?: string | null;
}, now = new Date()): EnvelopeStatus {
    if (row.envelopeErasedReason === 'gdpr_erasure')
        return 'erased';
    if (!row.encryptedReplayEnvelope || row.envelopeErasedReason === 'ttl_expired')
        return 'expired';
    if (row.envelopeExpiresAt && row.envelopeExpiresAt.getTime() <= now.getTime())
        return 'expired';
    if (row.envelopeExpiresAt && row.envelopeExpiresAt.getTime() - now.getTime() < 86400000)
        return 'expiring';
    return 'active';
}
/**
 * Records a dispatch that could not be processed at all.
 *
 * The UI payload stays redacted. A tenant-DEK envelope keeps the original body for 14 days so a
 * person can replay after fixing a provider key. GDPR erasure nulls the envelope immediately.
 */
export async function recordDeadLetter(source: EntityManager, entry: {
    source: 'dispatch' | 'resume';
    error: unknown;
    payload: Record<string, unknown>;
    eventId?: string | null;
    campaignId?: string | null;
    tenantId?: string | null;
    organizationId?: string | null;
    jobType?: string | null;
    provider?: string | null;
    attempts?: number | null;
}): Promise<void> {
    try {
        const em = source.fork();
        const now = new Date();
        const error = redactEmails(entry.error instanceof Error ? entry.error.message : String(entry.error)).slice(0, 4000);
        const record = em.create(MarketingDispatchDeadLetter, {
            source: entry.source,
            eventId: entry.eventId ?? null,
            campaignId: entry.campaignId ?? null,
            tenantId: entry.tenantId ?? null,
            organizationId: entry.organizationId ?? null,
            payload: redactPayload(entry.payload),
            error,
            jobType: entry.jobType ?? entry.source,
            provider: entry.provider ?? null,
            attempts: entry.attempts ?? 1,
            errorCodeNormalized: normalizeErrorCode(error),
            encryptedReplayEnvelope: JSON.stringify(entry.payload),
            envelopeExpiresAt: new Date(now.getTime() + REPLAY_ENVELOPE_TTL_DAYS * 86400000),
            envelopeErasedReason: null,
            dismissedAt: null,
            replayedAt: null,
        });
        em.persist(record);
        await em.flush();
    }
    catch {
        // Losing the record is bad, but throwing here would mask the original error.
    }
}
export async function pruneDeadLetters(source: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, now: Date, retentionDays = DEAD_LETTER_RETENTION_DAYS): Promise<number> {
    const cutoff = new Date(now.getTime() - retentionDays * 86400000);
    const where = {
        $and: [
            { $or: [{ tenantId: scope.tenantId }, { tenantId: null }] },
            { $or: [{ organizationId: scope.organizationId }, { organizationId: null }] },
            { createdAt: { $lt: cutoff } },
        ],
    };
    const rows = await findWithDecryption(source, MarketingDispatchDeadLetter, where, undefined, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
    });
    for (const row of rows)
        source.remove(row);
    if (rows.length > 0)
        await source.flush();
    return rows.length;
}
export async function expireReplayEnvelopes(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, now = new Date()): Promise<number> {
    const rows = await findWithDecryption(em, MarketingDispatchDeadLetter, { ...scope, envelopeExpiresAt: { $lt: now }, envelopeErasedReason: null }, undefined, scope);
    for (const row of rows) {
        row.encryptedReplayEnvelope = null;
        row.envelopeErasedReason = 'ttl_expired';
    }
    if (rows.length > 0)
        await em.flush();
    return rows.length;
}
export async function eraseReplayEnvelopesForScope(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}): Promise<number> {
    const rows = await findWithDecryption(em, MarketingDispatchDeadLetter, { ...scope, encryptedReplayEnvelope: { $ne: null } }, undefined, scope);
    for (const row of rows) {
        row.encryptedReplayEnvelope = null;
        row.envelopeErasedReason = 'gdpr_erasure';
    }
    if (rows.length > 0)
        await em.flush();
    return rows.length;
}
export type DeadLetterSummary = {
    id: string;
    source: 'dispatch' | 'resume';
    eventId: string | null;
    campaignId: string | null;
    error: string;
    createdAt: string;
    jobType: string | null;
    provider: string | null;
    attempts: number;
    errorCodeNormalized: string | null;
    envelopeStatus: EnvelopeStatus;
    envelopeExpiresAt: string | null;
    dismissedAt: string | null;
    replayedAt: string | null;
};
export async function listDeadLetters(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, options: {
    limit?: number;
    errorCode?: string;
    jobType?: string;
    provider?: string;
    campaignId?: string;
} = {}): Promise<DeadLetterSummary[]> {
    const where: Record<string, unknown> = { ...scope, dismissedAt: null };
    if (options.errorCode)
        where.errorCodeNormalized = options.errorCode;
    if (options.jobType)
        where.jobType = options.jobType;
    if (options.provider)
        where.provider = options.provider;
    if (options.campaignId)
        where.campaignId = options.campaignId;
    const rows = await findWithDecryption(em, MarketingDispatchDeadLetter, where, { orderBy: { createdAt: 'DESC' }, limit: Math.min(Math.max(options.limit ?? 50, 1), 200) }, scope);
    const now = new Date();
    return rows.map((row) => ({
        id: row.id,
        source: row.source,
        eventId: row.eventId ?? null,
        campaignId: row.campaignId ?? null,
        error: row.error,
        createdAt: row.createdAt.toISOString(),
        jobType: row.jobType ?? row.source,
        provider: row.provider ?? null,
        attempts: row.attempts ?? 1,
        errorCodeNormalized: row.errorCodeNormalized ?? normalizeErrorCode(row.error),
        envelopeStatus: envelopeStatus(row, now),
        envelopeExpiresAt: row.envelopeExpiresAt?.toISOString() ?? null,
        dismissedAt: row.dismissedAt?.toISOString() ?? null,
        replayedAt: row.replayedAt?.toISOString() ?? null,
    }));
}
export async function deadLetterKpis(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, now = new Date()): Promise<{
    pending: number;
    expiredEnvelopes: number;
    replayable: number;
    errors24h: number;
}> {
    const [rows] = await findAndCountWithDecryption(em, MarketingDispatchDeadLetter, { ...scope, dismissedAt: null }, undefined, scope);
    const day = now.getTime() - 86400000;
    let expiredEnvelopes = 0;
    let replayable = 0;
    let errors24h = 0;
    for (const row of rows) {
        const status = envelopeStatus(row, now);
        if (status === 'expired' || status === 'erased')
            expiredEnvelopes += 1;
        if (status === 'active' || status === 'expiring')
            replayable += 1;
        if (row.createdAt.getTime() >= day)
            errors24h += 1;
    }
    return { pending: rows.length, expiredEnvelopes, replayable, errors24h };
}
export async function readReplayEnvelope(em: EntityManager, scope: {
    tenantId: string;
    organizationId: string;
}, id: string, now = new Date()): Promise<{
    row: MarketingDispatchDeadLetter;
    payload: Record<string, unknown>;
} | null> {
    const row = await findOneWithDecryption(em, MarketingDispatchDeadLetter, { id, ...scope }, undefined, scope);
    if (!row)
        return null;
    if (envelopeStatus(row, now) === 'expired' || envelopeStatus(row, now) === 'erased')
        return null;
    if (!row.encryptedReplayEnvelope)
        return null;
    try {
        const payload = JSON.parse(row.encryptedReplayEnvelope) as Record<string, unknown>;
        return { row, payload };
    }
    catch {
        return null;
    }
}
