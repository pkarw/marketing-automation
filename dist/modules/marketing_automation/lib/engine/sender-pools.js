export const DEFAULT_HARD_BOUNCE_THRESHOLD = 0.05;
export const DEFAULT_COMPLAINT_THRESHOLD = 0.003;
export const DEFAULT_WINDOW_MINUTES = 15;
export const DEFAULT_MIN_ATTEMPTS = 100;
export function evaluatePoolCircuit(input) {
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
export function transactionalAutoPauseForbidden(poolType, action) {
    return poolType === 'transactional' && action === 'pause';
}
export function validateBimiSvg(svg) {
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
export function evaluateBimi(input) {
    const now = input.now ?? new Date();
    const dns = (input.dnsTxt ?? '').toLowerCase();
    const dnsRecord = !dns
        ? 'missing'
        : dns.includes('v=bimi1')
            ? 'ok'
            : 'invalid';
    const svgTinyPs = validateBimiSvg(input.svg);
    let vmc = 'missing';
    let daysUntilExpiry = null;
    if (input.vmcExpiresAt) {
        const ms = input.vmcExpiresAt.getTime() - now.getTime();
        daysUntilExpiry = Math.ceil(ms / 86400000);
        vmc = ms > 0 ? 'ok' : 'expired';
    }
    return { dnsRecord, svgTinyPs, vmc, daysUntilExpiry };
}
export function recommendedBimiRecord(domain, logoUrl) {
    return `v=BIMI1; l=${logoUrl}; a=https://${domain}/vmc.pem`;
}
export function maskEmail(email) {
    if (!email || !email.includes('@'))
        return '***';
    const [local, domain] = email.split('@');
    const visible = local.slice(0, 1) || '*';
    return `${visible}***@${domain}`;
}
export function smtpExplanation(code) {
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
