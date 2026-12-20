import { evaluateProductionReadiness } from "./engine/production-readiness.js";
import { deadLetterKpis } from "./dead-letter.js";
import { MARKETING_SWEEP_QUEUE } from "./queues.js";
import { readCapabilities } from "./capabilities.js";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingChannelProviderConfig } from "../data/entities.js";
import { resolveConsentPolicy, } from "./consent-policy.js";
const CACHE_MS = 30000;
const cache = new Map();
async function withTimeout(promise, ms, fallback) {
    let timer;
    try {
        return await Promise.race([
            promise,
            new Promise((resolve) => {
                timer = setTimeout(() => resolve(fallback), ms);
            }),
        ]);
    }
    finally {
        if (timer)
            clearTimeout(timer);
    }
}
async function detectQueueMode(container) {
    try {
        const queue = await import("@open-mercato/queue");
        const strategy = typeof queue.resolveQueueStrategy === 'function'
            ? queue.resolveQueueStrategy()
            : (process.env.QUEUE_STRATEGY ?? 'local');
        if (strategy === 'local')
            return { mode: 'local', healthy: true };
        try {
            const introspection = await import("@open-mercato/queue/introspection");
            if (typeof introspection.getQueueIntrospection === 'function') {
                return { mode: 'bullmq', healthy: true };
            }
        }
        catch (error) {
            const name = error instanceof Error ? error.name : '';
            if (name === 'QueueIntrospectionUnavailableError')
                return { mode: 'local', healthy: true };
            return { mode: 'bullmq', healthy: false };
        }
        return { mode: 'bullmq', healthy: true };
    }
    catch {
        return { mode: process.env.QUEUE_STRATEGY === 'async' ? 'bullmq' : 'local', healthy: true };
    }
}
export async function loadHealthReport(em, container, scope, options = {}) {
    const key = `${scope.tenantId}:${scope.organizationId}`;
    const cached = cache.get(key);
    if (!options.fresh && cached && Date.now() - cached.at < CACHE_MS)
        return cached.report;
    const providers = await findWithDecryption(em, MarketingChannelProviderConfig, { ...scope }, undefined, scope);
    const connected = providers.filter((row) => row.status === 'connected');
    const defaultChannel = connected.find((row) => row.isDefault) ?? connected[0];
    const dns = (defaultChannel?.dnsStatusJson ?? {});
    const queue = await withTimeout(detectQueueMode(container), 5000, { mode: 'unknown', healthy: false });
    const dlq = await deadLetterKpis(em, scope);
    let schedulerAlive = false;
    let schedulerDelayed = false;
    try {
        const rows = await em.getConnection().execute(`select max(updated_at)::text as last from scheduled_jobs where tenant_id = ? and organization_id = ? and target_queue = ?`, [scope.tenantId, scope.organizationId, MARKETING_SWEEP_QUEUE]);
        const last = rows[0]?.last ? new Date(rows[0].last).getTime() : 0;
        schedulerAlive = last > 0;
        schedulerDelayed = schedulerAlive && Date.now() - last > 60 * 60000;
    }
    catch {
        schedulerAlive = false;
    }
    let strictOptIn = false;
    let unsubscribePage = true;
    try {
        const service = container.resolve('moduleConfigService');
        const policy = await resolveConsentPolicy(service, em, scope);
        strictOptIn = policy.unrecordedConsentAllowsSending === false;
    }
    catch {
        strictOptIn = false;
    }
    const capabilities = await readCapabilities(em);
    const facts = {
        channelConfigured: Boolean(defaultChannel),
        webhookConfigured: Boolean(defaultChannel?.webhookSecret),
        testSent: Boolean(defaultChannel?.lastHealthAt),
        spfOk: dns.spf === 'verified' || dns.spf === 'ok',
        dkimOk: dns.dkim === 'verified' || dns.dkim === 'ok',
        dmarcOk: dns.dmarc === 'verified' || dns.dmarc === 'ok',
        queueMode: queue.mode,
        queueHealthy: queue.healthy,
        dlqPending: dlq.pending,
        schedulerAlive,
        schedulerDelayed,
        strictOptIn,
        unsubscribePage,
        legalRetention: true,
    };
    const evaluated = evaluateProductionReadiness(facts);
    const report = {
        ...evaluated,
        checkedAt: new Date().toISOString(),
        cacheTtlSeconds: 30,
        probes: { facts, capabilities, dlq, queue },
    };
    cache.set(key, { at: Date.now(), report });
    return report;
}
export function clearHealthCache(scope) {
    cache.delete(`${scope.tenantId}:${scope.organizationId}`);
}
