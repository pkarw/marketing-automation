/**
 * Sender-pool routing and bounce-spike circuit breaker.
 *
 * Transactional pools never auto-pause: invoices and password resets must keep
 * flowing. Marketing/bulk pools pause when the sliding window exceeds the
 * configured hard-bounce or complaint threshold on a large enough sample.
 */
export type PoolType = 'transactional' | 'marketing';
export type CircuitMode = 'auto_pause' | 'alert_only' | 'fallback';
export type CircuitWindow = {
    attempts: number;
    hardBounces: number;
    complaints: number;
};
export type CircuitDecision = {
    trip: false;
    reason: 'too_few_attempts' | 'within_tolerance' | 'transactional_alert_only';
} | {
    trip: true;
    action: 'pause' | 'alert' | 'fallback';
    hardBounceRate: number;
    complaintRate: number;
    attempts: number;
};
export const DEFAULT_HARD_BOUNCE_THRESHOLD = 0.05;
export const DEFAULT_COMPLAINT_THRESHOLD = 0.003;
export const DEFAULT_WINDOW_MINUTES = 15;
export const DEFAULT_MIN_ATTEMPTS = 100;
export function evaluatePoolCircuit(input: {
    poolType: PoolType;
    circuitMode: CircuitMode;
    window: CircuitWindow;
    hardBounceThreshold?: number;
    complaintThreshold?: number;
    minAttempts?: number;
}): CircuitDecision {
    const minAttempts = input.minAttempts ?? DEFAULT_MIN_ATTEMPTS;
    if (input.window.attempts < minAttempts)
        return { trip: false, reason: 'too_few_attempts' };
    const hardBounceRate = input.window.hardBounces / input.window.attempts;
    const complaintRate = input.window.complaints / input.window.attempts;
    const bounceTrip = hardBounceRate > (input.hardBounceThreshold ?? DEFAULT_HARD_BOUNCE_THRESHOLD);
    const complaintTrip = complaintRate > (input.complaintThreshold ?? DEFAULT_COMPLAINT_THRESHOLD);
    if (!bounceTrip && !complaintTrip)
        return { trip: false, reason: 'within_tolerance' };
    if (input.poolType === 'transactional') {
        if (input.circuitMode === 'fallback') {
            return { trip: true, action: 'fallback', hardBounceRate, complaintRate, attempts: input.window.attempts };
        }
        return { trip: true, action: 'alert', hardBounceRate, complaintRate, attempts: input.window.attempts };
    }
    return { trip: true, action: 'pause', hardBounceRate, complaintRate, attempts: input.window.attempts };
}
export function transactionalAutoPauseForbidden(poolType: PoolType, action: string): boolean {
    return poolType === 'transactional' && action === 'pause';
}
export type BimiCheck = {
    dnsRecord: 'ok' | 'missing' | 'invalid';
    svgTinyPs: 'ok' | 'invalid';
    vmc: 'ok' | 'missing' | 'expired';
    daysUntilExpiry: number | null;
};
export function validateBimiSvg(svg: string | null | undefined): BimiCheck['svgTinyPs'] {
    if (!svg)
        return 'invalid';
    const trimmed = svg.trim();
    if (!trimmed.includes('<svg'))
        return 'invalid';
    if (/<script/i.test(trimmed) || /javascript:/i.test(trimmed))
        return 'invalid';
    if (!/baseProfile\s*=\s*['"]tiny-ps['"]/i.test(trimmed) && !/tiny-ps/i.test(trimmed))
        return 'invalid';
    return 'ok';
}
export function evaluateBimi(input: {
    dnsTxt?: string | null;
    svg?: string | null;
    vmcExpiresAt?: Date | null;
    now?: Date;
}): BimiCheck {
    const now = input.now ?? new Date();
    const dns = (input.dnsTxt ?? '').toLowerCase();
    const dnsRecord: BimiCheck['dnsRecord'] = !dns
        ? 'missing'
        : dns.includes('v=bimi1')
            ? 'ok'
            : 'invalid';
    const svgTinyPs = validateBimiSvg(input.svg);
    let vmc: BimiCheck['vmc'] = 'missing';
    let daysUntilExpiry: number | null = null;
    if (input.vmcExpiresAt) {
        const ms = input.vmcExpiresAt.getTime() - now.getTime();
        daysUntilExpiry = Math.ceil(ms / 86400000);
        vmc = ms > 0 ? 'ok' : 'expired';
    }
    return { dnsRecord, svgTinyPs, vmc, daysUntilExpiry };
}
export function recommendedBimiRecord(domain: string, logoUrl: string): string {
    return `v=BIMI1; l=${logoUrl}; a=https://${domain}/vmc.pem`;
}
export function maskEmail(email: string | null | undefined): string {
    if (!email || !email.includes('@'))
        return '***';
    const [local, domain] = email.split('@');
    const visible = local.slice(0, 1) || '*';
    return `${visible}***@${domain}`;
}
export function smtpExplanation(code: string): {
    explanationKey: string;
    fallback: string;
} {
    if (code.startsWith('550')) {
        return { explanationKey: 'marketing_automation.deliverability.circuitBreaker.smtp550', fallback: 'Rejected by the mailbox provider reputation or policy filter.' };
    }
    if (code.startsWith('421')) {
        return { explanationKey: 'marketing_automation.deliverability.circuitBreaker.smtp421', fallback: 'Temporary ISP throttling. Resume more slowly.' };
    }
    if (code.startsWith('554')) {
        return { explanationKey: 'marketing_automation.deliverability.circuitBreaker.smtp554', fallback: 'Content or IP reputation rejection. Check SNDS before resuming.' };
    }
    return { explanationKey: 'marketing_automation.deliverability.circuitBreaker.smtpOther', fallback: 'Review the SMTP diagnostic before resuming the pool.' };
}
