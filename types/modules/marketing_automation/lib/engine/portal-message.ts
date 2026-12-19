export const SEND_PORTAL_MESSAGE_DEFAULTS = {
    placement: 'dashboard' as 'home' | 'dashboard' | 'both',
    variant: 'card' as 'banner' | 'card' | 'info',
    priority: 'normal' as 'low' | 'normal' | 'high',
    expiresInMinutes: 7 * 24 * 60,
    isServiceNotice: false,
};
export const PRIORITY_RANK: Record<'low' | 'normal' | 'high', number> = {
    low: 1,
    normal: 2,
    high: 3,
};
export type PortalMessageCandidate = {
    id: string;
    priority: number;
    createdAt: Date;
    placement: 'home' | 'dashboard' | 'both';
    expiresAt: Date | null;
    dismissedAt: Date | null;
    clickedAt: Date | null;
};
export function pickPortalMessage(messages: PortalMessageCandidate[], placement: 'home' | 'dashboard', now: Date): PortalMessageCandidate | null {
    const eligible = messages.filter((message) => {
        if (message.dismissedAt)
            return false;
        if (message.expiresAt && message.expiresAt.getTime() <= now.getTime())
            return false;
        return message.placement === 'both' || message.placement === placement;
    });
    eligible.sort((left, right) => {
        if (right.priority !== left.priority)
            return right.priority - left.priority;
        return right.createdAt.getTime() - left.createdAt.getTime();
    });
    return eligible[0] ?? null;
}
export const NOTIFY_STAFF_PUSH_DEFAULTS = {
    recipient: 'crm_owner' as 'crm_owner' | 'user' | 'role',
    urgency: 'normal' as 'normal' | 'urgent',
    throttleCount: 1,
    throttleMinutes: 4 * 60,
    titleMax: 65,
    bodyMax: 160,
    deepLink: 'person' as 'person' | 'company' | 'deal' | 'order',
};
