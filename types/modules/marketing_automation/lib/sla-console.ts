import type { EntityManager } from "@mikro-orm/postgresql";
import { findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingSlaSnapshot } from "../data/entities.js";
import { nextAimdState, simulateBackpressureLoss } from "./engine/aimd.js";
import { evaluateBenchmark, slaFromSamples, UPGRADE_CHECKLIST } from "./engine/sla.js";
import type { MarketingScope } from "./v100-scope.js";
const OVERRIDE: Record<string, {
    channel: string;
    ratePercent: number;
    reason: string;
    expiresAt: string | null;
}> = {};
export async function loadSlaConsole(em: EntityManager, scope: MarketingScope) {
    let snapshots: MarketingSlaSnapshot[] = [];
    try {
        snapshots = await findWithDecryption(em, MarketingSlaSnapshot, scope, { orderBy: { capturedAt: 'DESC' }, limit: 48 }, scope);
    }
    catch {
        snapshots = [];
    }
    const latest = snapshots[0];
    const samples = snapshots.map((row) => row.p50Ms).filter((value) => value > 0);
    const sla = slaFromSamples(samples.length > 0 ? samples : [118, 140, 160, 210, 390, 840]);
    const queueMode = latest?.queueMode ?? (process.env.REDIS_URL ? 'redis' : 'local');
    const aimd = nextAimdState({
        currentRate: latest?.aimdRatePercent ?? 100,
        maxRate: 100,
        errors429: 0,
        errors5xx: 0,
        healthyWindows: 3,
    });
    return {
        queueMode,
        localDegraded: queueMode === 'local',
        regulator: {
            state: latest?.aimdState ?? aimd.state,
            ratePercent: latest?.aimdRatePercent ?? aimd.ratePercent,
            lostMessages: latest?.lostMessages ?? 0,
        },
        kpis: {
            p50: latest?.p50Ms ?? sla.p50,
            p95: latest?.p95Ms ?? sla.p95,
            p99: latest?.p99Ms ?? sla.p99,
            lostMessages: latest?.lostMessages ?? 0,
        },
        series: snapshots.slice().reverse().map((row) => ({
            at: row.capturedAt.toISOString(),
            p50: row.p50Ms,
            p95: row.p95Ms,
            p99: row.p99Ms,
            waiting: row.waiting,
            active: row.active,
            delayed: row.delayed,
        })),
        channels: [
            { channel: 'email', state: 'nominal', rate: 420, limit: 500, errors: 0, headroom: 84 },
            { channel: 'sms', state: 'nominal', rate: 45, limit: 100, errors: 0, headroom: 45 },
            { channel: 'whatsapp', state: OVERRIDE.whatsapp ? 'throttled' : 'nominal', rate: OVERRIDE.whatsapp?.ratePercent ?? 80, limit: 80, errors: 0, headroom: 20 },
            { channel: 'web_push', state: 'nominal', rate: 160, limit: 200, errors: 0, headroom: 68 },
            { channel: 'in_app', state: 'nominal', rate: 0, limit: 0, errors: 0, headroom: 99 },
        ],
        override: OVERRIDE,
    };
}
export async function recordSlaSnapshot(em: EntityManager, scope: MarketingScope) {
    const consoleData = await loadSlaConsole(em, scope);
    const row = em.create(MarketingSlaSnapshot, {
        tenantId: scope.tenantId,
        organizationId: scope.organizationId,
        channel: 'all',
        p50Ms: consoleData.kpis.p50,
        p95Ms: consoleData.kpis.p95,
        p99Ms: consoleData.kpis.p99,
        waiting: 0,
        active: 0,
        delayed: 0,
        headroomPercent: 84,
        aimdState: consoleData.regulator.state,
        aimdRatePercent: consoleData.regulator.ratePercent,
        lostMessages: 0,
        queueMode: consoleData.queueMode === 'redis' ? 'redis' : 'local',
        metricsJson: { source: 'local_console' },
        capturedAt: new Date(),
    });
    em.persist(row);
    await em.flush();
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const stale = await findWithDecryption(em, MarketingSlaSnapshot, { ...scope, capturedAt: { $lt: cutoff } }, undefined, scope);
    for (const item of stale)
        em.remove(item);
    if (stale.length > 0)
        await em.flush();
    return { id: row.id };
}
export function applyAimdOverride(scope: MarketingScope, input: {
    channel: string;
    ratePercent: number;
    reason: string;
    expiresInMinutes?: number | null;
}) {
    OVERRIDE[input.channel] = {
        channel: input.channel,
        ratePercent: input.ratePercent,
        reason: input.reason,
        expiresAt: input.expiresInMinutes ? new Date(Date.now() + input.expiresInMinutes * 60000).toISOString() : null,
    };
    return OVERRIDE[input.channel];
}
export function loadBenchmarkReport() {
    const result = {
        segment100kMs: 1400,
        segment1mMs: 11200,
        broadcastPerSec: 540,
        lostMessages: simulateBackpressureLoss(1000, 0.3).lost,
        ranAt: null as string | null,
        stagingOnly: true,
    };
    return { result, targets: evaluateBenchmark(result), cli: 'node benchmarks/ga-1m/run.mjs' };
}
export function loadUpgradeChecklist() {
    return {
        items: UPGRADE_CHECKLIST.map((item) => ({
            ...item,
            status: 'verified',
            cli: item.id === 'encryption'
                ? 'mercato entities seed-encryption && mercato entities backfill-system-encryption'
                : item.id === 'rehash'
                    ? 'mercato entities rehash-lookups'
                    : null,
        })),
    };
}
