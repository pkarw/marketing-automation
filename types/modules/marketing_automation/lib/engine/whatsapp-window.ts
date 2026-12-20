export const WHATSAPP_WINDOW_MS = 24 * 60 * 60 * 1000;
export type WhatsappStepMode = 'hsm' | 'session';
export type WhatsappClosedWindowFallback = 'hsm' | 'email' | 'sms' | 'skip';
export function isWhatsappWindowOpen(lastCustomerMessageAt: Date | string | null | undefined, now = new Date()): boolean {
    if (!lastCustomerMessageAt)
        return false;
    const at = lastCustomerMessageAt instanceof Date ? lastCustomerMessageAt : new Date(lastCustomerMessageAt);
    if (Number.isNaN(at.getTime()))
        return false;
    return now.getTime() - at.getTime() < WHATSAPP_WINDOW_MS;
}
export function resolveWhatsappSend(input: {
    mode: WhatsappStepMode;
    windowOpen: boolean;
    fallback?: WhatsappClosedWindowFallback | null;
    hsmApproved: boolean;
}): {
    action: 'hsm' | 'session' | 'email' | 'sms' | 'skip';
    reason: string;
} {
    if (input.mode === 'hsm') {
        if (!input.hsmApproved)
            return { action: 'skip', reason: 'hsm_not_approved' };
        return { action: 'hsm', reason: 'hsm_always' };
    }
    if (input.windowOpen)
        return { action: 'session', reason: 'window_open' };
    if (!input.fallback)
        return { action: 'skip', reason: 'fallback_required' };
    if (input.fallback === 'hsm') {
        if (!input.hsmApproved)
            return { action: 'skip', reason: 'hsm_not_approved' };
        return { action: 'hsm', reason: 'window_closed_hsm' };
    }
    return { action: input.fallback, reason: `window_closed_${input.fallback}` };
}
export function isStopCommand(text: string | null | undefined): boolean {
    const value = (text ?? '').trim().toUpperCase();
    return value === 'STOP' || value === 'UNSUBSCRIBE' || value === 'WYPISZ' || value === 'WYPISZ SIĘ';
}
export function whatsappStatusLabel(status: string): 'approved' | 'pending' | 'rejected' {
    const value = status.toLowerCase();
    if (value === 'approved')
        return 'approved';
    if (value === 'rejected')
        return 'rejected';
    return 'pending';
}
