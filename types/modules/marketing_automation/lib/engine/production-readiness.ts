export type ReadinessAreaId = 'channel' | 'dns' | 'queue' | 'scheduler' | 'consent';
export type ReadinessAreaStatus = 'ok' | 'warning' | 'error';
export type ReadinessArea = {
    id: ReadinessAreaId;
    score: number;
    max: 20;
    status: ReadinessAreaStatus;
    fixAction: string | null;
};
export type ProductionReadinessFacts = {
    channelConfigured: boolean;
    webhookConfigured: boolean;
    testSent: boolean;
    spfOk: boolean;
    dkimOk: boolean;
    dmarcOk: boolean;
    queueMode: 'local' | 'bullmq' | 'unknown';
    queueHealthy: boolean;
    dlqPending: number;
    schedulerAlive: boolean;
    schedulerDelayed: boolean;
    strictOptIn: boolean;
    unsubscribePage: boolean;
    legalRetention: boolean;
};
export type ProductionReadinessReport = {
    score: number;
    areas: ReadinessArea[];
    queueMode: ProductionReadinessFacts['queueMode'];
};
function area(id: ReadinessAreaId, score: number, status: ReadinessAreaStatus, fixAction: string | null): ReadinessArea {
    return { id, score, max: 20, status, fixAction };
}
/**
 * Production Readiness Score, 0–100, from live facts.
 *
 * Local queue mode is a warning with partial credit, never a red worker outage. Each area is
 * worth 20 points so a missing DNS record cannot hide behind a healthy channel.
 */
export function evaluateProductionReadiness(facts: ProductionReadinessFacts): ProductionReadinessReport {
    const channelScore = !facts.channelConfigured ? 0 : (!facts.webhookConfigured || !facts.testSent ? 10 : 20);
    const dnsScore = (!facts.spfOk || !facts.dkimOk) ? 0 : (!facts.dmarcOk ? 10 : 20);
    let queueScore = 20;
    let queueStatus: ReadinessAreaStatus = 'ok';
    let queueFix: string | null = null;
    if (!facts.queueHealthy || facts.dlqPending > 50) {
        queueScore = 0;
        queueStatus = 'error';
        queueFix = 'test_queue_ping';
    }
    else if (facts.queueMode === 'local') {
        queueScore = 15;
        queueStatus = 'warning';
        queueFix = 'test_queue_ping';
    }
    let schedulerScore = 20;
    let schedulerStatus: ReadinessAreaStatus = 'ok';
    let schedulerFix: string | null = null;
    if (!facts.schedulerAlive) {
        schedulerScore = 0;
        schedulerStatus = 'error';
        schedulerFix = 'reregister_schedules';
    }
    else if (facts.schedulerDelayed) {
        schedulerScore = 10;
        schedulerStatus = 'warning';
        schedulerFix = 'reregister_schedules';
    }
    let consentScore = 20;
    let consentStatus: ReadinessAreaStatus = 'ok';
    let consentFix: string | null = null;
    if (!facts.strictOptIn || !facts.unsubscribePage) {
        consentScore = 0;
        consentStatus = 'error';
        consentFix = 'enable_strict_pke_defaults';
    }
    else if (!facts.legalRetention) {
        consentScore = 10;
        consentStatus = 'warning';
        consentFix = 'enable_strict_pke_defaults';
    }
    const areas: ReadinessArea[] = [
        area('channel', channelScore, channelScore === 20 ? 'ok' : channelScore === 0 ? 'error' : 'warning', channelScore === 20 ? null : 'open_channel_wizard'),
        area('dns', dnsScore, dnsScore === 20 ? 'ok' : dnsScore === 0 ? 'error' : 'warning', dnsScore === 20 ? null : 'open_dns_checker'),
        area('queue', queueScore, queueStatus, queueFix),
        area('scheduler', schedulerScore, schedulerStatus, schedulerFix),
        area('consent', consentScore, consentStatus, consentFix),
    ];
    return {
        score: areas.reduce((sum, entry) => sum + entry.score, 0),
        areas,
        queueMode: facts.queueMode,
    };
}
