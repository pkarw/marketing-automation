export const SEND_PORTAL_MESSAGE_DEFAULTS = {
    placement: 'dashboard',
    variant: 'card',
    priority: 'normal',
    expiresInMinutes: 7 * 24 * 60,
    isServiceNotice: false,
};
export const PRIORITY_RANK = {
    low: 1,
    normal: 2,
    high: 3,
};
export function pickPortalMessage(messages, placement, now) {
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
    recipient: 'crm_owner',
    urgency: 'normal',
    throttleCount: 1,
    throttleMinutes: 4 * 60,
    titleMax: 65,
    bodyMax: 160,
    deepLink: 'person',
};
