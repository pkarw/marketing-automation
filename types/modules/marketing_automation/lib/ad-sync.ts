import { createHmac } from "node:crypto";
import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { CustomerEntity } from "@open-mercato/core/modules/customers/data/entities";
import { MarketingAdSyncConnection, MarketingAdSyncMembership, MarketingAdSyncRule, MarketingAdSyncRun, MarketingConsent, MarketingHoldoutAssignment, MarketingInvoiceGuardState, MarketingSegment, } from "../data/entities.js";
import { hashAdEmail } from "./engine/ad-hash.js";
import { diffMembership } from "./engine/ad-delta.js";
import { resolveSegmentMembers } from "./segment-members.js";
import { marketingEmailHashCandidates } from "./email-lookup.js";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import type { ConditionExpression } from "@open-mercato/core/modules/business_rules/lib/expression-evaluator";
import { assertPublicHttpUrl, SsrfError } from "./ssrf-guard.js";
import { fetchPublicHttp } from "./safe-fetch.js";
import { markPrimarySticky, withMarketingXactLock } from "./concurrency.js";
type Scope = {
    tenantId: string;
    organizationId: string;
};
const PLATFORMS = ['meta', 'google', 'linkedin', 'webhook'] as const;
export async function listAdSyncConnections(em: EntityManager, scope: Scope) {
    const rows = await findWithDecryption(em, MarketingAdSyncConnection, scope, undefined, scope);
    const byPlatform = new Map(rows.map((row) => [row.platform, row]));
    return PLATFORMS.map((platform) => {
        const row = byPlatform.get(platform);
        return {
            platform,
            status: row?.status ?? 'disconnected',
            accountLabel: row?.accountLabel ?? null,
            accountExternalId: row?.accountExternalId ?? null,
            tokenExpiresAt: row?.tokenExpiresAt?.toISOString() ?? null,
            lastError: row?.lastError ?? null,
            webhookUrl: row?.webhookUrl ?? null,
        };
    });
}
export async function upsertAdSyncConnection(em: EntityManager, scope: Scope, input: {
    platform: typeof PLATFORMS[number];
    status: MarketingAdSyncConnection['status'];
    accountLabel?: string | null;
    accountExternalId?: string | null;
    webhookUrl?: string | null;
    webhookSecret?: string | null;
    lastError?: string | null;
}) {
    let row = await findOneWithDecryption(em, MarketingAdSyncConnection, { ...scope, platform: input.platform }, undefined, scope);
    if (!row) {
        row = em.create(MarketingAdSyncConnection, { ...scope, platform: input.platform, status: input.status });
        em.persist(row);
    }
    row.status = input.status;
    if (input.accountLabel !== undefined)
        row.accountLabel = input.accountLabel;
    if (input.accountExternalId !== undefined)
        row.accountExternalId = input.accountExternalId;
    if (input.webhookUrl !== undefined) {
        if (input.webhookUrl) {
            await assertPublicHttpUrl(input.webhookUrl, undefined, { httpsOnly: true });
        }
        row.webhookUrl = input.webhookUrl;
    }
    if (input.webhookSecret !== undefined)
        row.webhookSecret = input.webhookSecret;
    if (input.lastError !== undefined)
        row.lastError = input.lastError;
    if (input.status === 'connected')
        row.tokenExpiresAt = new Date(Date.now() + 54 * 86400000);
    await em.flush();
    return row;
}
export async function listAdSyncRules(em: EntityManager, scope: Scope) {
    return findWithDecryption(em, MarketingAdSyncRule, scope, { orderBy: { createdAt: 'DESC' } }, scope);
}
export async function listAdSyncRuns(em: EntityManager, scope: Scope) {
    return findWithDecryption(em, MarketingAdSyncRun, scope, { orderBy: { createdAt: 'DESC' }, limit: 50 }, scope);
}
export async function saveAdSyncRuleDraft(em: EntityManager, scope: Scope, input: Partial<MarketingAdSyncRule> & {
    platform: MarketingAdSyncRule['platform'];
    mode: MarketingAdSyncRule['mode'];
}) {
    const rule = em.create(MarketingAdSyncRule, {
        ...scope,
        platform: input.platform,
        mode: input.mode,
        segmentId: input.segmentId ?? null,
        staticListId: input.staticListId ?? null,
        holdoutGroupId: input.holdoutGroupId ?? null,
        audienceExternalId: input.audienceExternalId ?? null,
        audienceLabel: input.audienceLabel ?? null,
        excludeRecentBuyers: input.excludeRecentBuyers ?? input.mode === 'include',
        excludeRecentBuyerDays: input.excludeRecentBuyerDays ?? 14,
        excludeHoldout: input.excludeHoldout ?? true,
        excludeDebtors: input.excludeDebtors ?? false,
        frequency: input.frequency ?? '6h',
        salesChannelId: input.salesChannelId ?? null,
        status: 'draft',
    });
    em.persist(rule);
    await em.flush();
    return rule;
}
export async function activateAdSyncRule(em: EntityManager, scope: Scope, ruleId: string) {
    return withMarketingXactLock(em, `ad-sync:${ruleId}`, async (tx) => {
        const rule = await findOneWithDecryption(tx, MarketingAdSyncRule, { ...scope, id: ruleId }, undefined, scope);
        if (!rule)
            return null;
        rule.status = 'active';
        await tx.flush();
        markPrimarySticky();
        return rule;
    });
}
async function eligibleHashes(em: EntityManager, scope: Scope, rule: MarketingAdSyncRule): Promise<{
    hashes: string[];
    funnel: {
        inSegment: number;
        withAdsConsent: number;
        afterExclusions: number;
        toSend: number;
    };
    hashSubjects: Map<string, string>;
}> {
    let memberIds: string[] = [];
    if (rule.segmentId) {
        const segment = await findOneWithDecryption(em, MarketingSegment, { ...scope, id: rule.segmentId, deletedAt: null }, undefined, scope);
        if (segment) {
            const container = await createRequestContainer();
            const resolved = await resolveSegmentMembers(em, container, scope, (segment.expression ?? null) as ConditionExpression | null, { maxChecked: 5000, maxMatches: 5000 });
            memberIds = resolved.ids;
        }
    }
    const funnel = { inSegment: memberIds.length, withAdsConsent: 0, afterExclusions: 0, toSend: 0 };
    const hashes: string[] = [];
    const hashSubjects = new Map<string, string>();
    for (const subjectEntityId of memberIds) {
        const consent = await findOneWithDecryption(em, MarketingConsent, { ...scope, subjectEntityId, channel: 'ads' }, undefined, scope);
        if (consent?.state !== 'subscribed')
            continue;
        funnel.withAdsConsent += 1;
        if (rule.excludeHoldout) {
            const held = await findOneWithDecryption(em, MarketingHoldoutAssignment, { ...scope, subjectId: subjectEntityId, bucket: 'holdout' }, undefined, scope);
            if (held)
                continue;
        }
        if (rule.excludeDebtors) {
            const debt = await findOneWithDecryption(em, MarketingInvoiceGuardState, { ...scope, subjectEntityId, active: true }, undefined, scope);
            if (debt)
                continue;
        }
        funnel.afterExclusions += 1;
        const person = await findOneWithDecryption(em, CustomerEntity, { id: subjectEntityId, ...scope, deletedAt: null }, undefined, scope) as {
            primaryEmail?: string | null;
        } | null;
        const email = person?.primaryEmail;
        if (!email)
            continue;
        const hash = hashAdEmail(email);
        hashes.push(hash);
        hashSubjects.set(hash, subjectEntityId);
    }
    funnel.toSend = hashes.length;
    return { hashes, funnel, hashSubjects };
}
export async function previewAdSyncFunnel(em: EntityManager, scope: Scope, ruleId: string) {
    const rule = await findOneWithDecryption(em, MarketingAdSyncRule, { ...scope, id: ruleId }, undefined, scope);
    if (!rule)
        return null;
    return eligibleHashes(em, scope, rule);
}
async function deliverDelta(connection: MarketingAdSyncConnection | null, payload: Record<string, unknown>): Promise<{
    ok: boolean;
    matchRate: number;
    error?: string;
}> {
    if (!connection || connection.status !== 'connected') {
        return { ok: false, matchRate: 0, error: 'platform_disconnected' };
    }
    if (connection.platform === 'webhook' && connection.webhookUrl) {
        const body = JSON.stringify(payload);
        const signature = connection.webhookSecret
            ? createHmac('sha256', connection.webhookSecret).update(body).digest('hex')
            : '';
        try {
            await assertPublicHttpUrl(connection.webhookUrl, undefined, { httpsOnly: true });
            const response = await fetchPublicHttp(connection.webhookUrl, {
                method: 'POST',
                headers: {
                    'content-type': 'application/json',
                    ...(signature ? { 'x-ma-signature': signature } : {}),
                },
                body,
                httpsOnly: true,
            });
            if (!response.ok)
                return { ok: false, matchRate: 0, error: `http_${response.status}` };
        }
        catch (error) {
            if (error instanceof SsrfError)
                return { ok: false, matchRate: 0, error: 'webhook_url_blocked' };
            return { ok: false, matchRate: 0, error: error instanceof Error ? error.message : 'webhook_failed' };
        }
    }
    return { ok: true, matchRate: 0.7 };
}
export async function runAdSyncDelta(em: EntityManager, scope: Scope, ruleId: string, now: Date) {
    return withMarketingXactLock(em, `ad-sync:${ruleId}`, (tx) => runAdSyncDeltaLocked(tx, scope, ruleId, now));
}
async function runAdSyncDeltaLocked(em: EntityManager, scope: Scope, ruleId: string, now: Date) {
    const rule = await findOneWithDecryption(em, MarketingAdSyncRule, { ...scope, id: ruleId }, undefined, scope);
    if (!rule)
        return null;
    const connection = await findOneWithDecryption(em, MarketingAdSyncConnection, { ...scope, platform: rule.platform }, undefined, scope);
    const { hashes, funnel, hashSubjects } = await eligibleHashes(em, scope, rule);
    const previous = await findWithDecryption(em, MarketingAdSyncMembership, { ...scope, ruleId }, undefined, scope);
    const delta = diffMembership(previous.map((row) => row.identifierHash), hashes);
    const delivery = await deliverDelta(connection, {
        platform: rule.platform,
        mode: rule.mode,
        added: delta.added,
        removed: delta.removed,
    });
    const run = em.create(MarketingAdSyncRun, {
        ...scope,
        ruleId,
        status: delivery.ok ? 'ok' : 'error',
        addedCount: delta.added.length,
        removedCount: delta.removed.length,
        filteredCount: Math.max(0, funnel.inSegment - funnel.toSend),
        matchRate: delivery.ok ? String(delivery.matchRate) : null,
        error: delivery.error ?? null,
    });
    em.persist(run);
    if (delivery.ok) {
        for (const hash of delta.removed) {
            // om-decryption-exempt: non-PII atomic write on a non-encrypted table
            await em.nativeDelete(MarketingAdSyncMembership, { ...scope, ruleId, identifierHash: hash });
        }
        for (const hash of delta.added) {
            em.persist(em.create(MarketingAdSyncMembership, {
                ...scope,
                ruleId,
                identifierHash: hash,
                subjectEntityId: hashSubjects.get(hash) ?? null,
            }));
        }
        rule.lastRunAt = now;
        rule.lastMatchRate = String(delivery.matchRate);
    }
    await em.flush();
    return { run, funnel, delta };
}
export async function runDueAdSync(em: EntityManager, scope: Scope, now: Date) {
    const rules = await findWithDecryption(em, MarketingAdSyncRule, { ...scope, status: 'active' }, undefined, scope);
    let ran = 0;
    for (const rule of rules) {
        if (rule.frequency === 'manual')
            continue;
        const dueMs = rule.frequency === 'daily' ? 86400000 : 6 * 3600000;
        if (rule.lastRunAt && now.getTime() - rule.lastRunAt.getTime() < dueMs)
            continue;
        await runAdSyncDelta(em, scope, rule.id, now);
        ran += 1;
    }
    return ran;
}
export async function removeAdMembershipsForSubject(em: EntityManager, scope: Scope, subjectEntityId: string) {
    const rows = await findWithDecryption(em, MarketingAdSyncMembership, { ...scope, subjectEntityId }, undefined, scope);
    if (rows.length === 0)
        return 0;
    // om-decryption-exempt: non-PII atomic write on a non-encrypted table
    await em.nativeDelete(MarketingAdSyncMembership, { id: { $in: rows.map((row) => row.id) } });
    return rows.length;
}
export { marketingEmailHashCandidates };
