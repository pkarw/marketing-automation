export const WEBHOOK_CATALOG = [
    {
        id: 'campaign.sent',
        group: 'campaigns',
        version: '1.0.0',
        description: 'Fired after a send is handed to the ESP.',
        presets: [
            { id: 'vip_email', label: 'E-commerce VIP email', payload: { event: 'campaign.sent', channel: 'email', status: 'delivered', campaign: 'VIP winback' } },
            { id: 'sms', label: 'SMS reminder', payload: { event: 'campaign.sent', channel: 'sms', status: 'delivered', campaign: 'Cart reminder' } },
        ],
    },
    {
        id: 'campaign.bounced',
        group: 'campaigns',
        version: '1.0.0',
        description: 'Fired when a provider reports a bounce.',
        presets: [
            { id: 'hard', label: 'Hard bounce', payload: { event: 'campaign.bounced', bounce: 'hard', channel: 'email' } },
            { id: 'soft', label: 'Soft bounce', payload: { event: 'campaign.bounced', bounce: 'soft', channel: 'email' } },
        ],
    },
    {
        id: 'consent.updated',
        group: 'consents',
        version: '1.0.0',
        description: 'Fired when a consent state changes.',
        presets: [
            { id: 'doi', label: 'Customer confirmed DOI', payload: { event: 'consent.updated', channel: 'email', state: 'subscribed', source: 'customer' } },
            { id: 'whatsapp_stop', label: 'WhatsApp STOP', payload: { event: 'consent.updated', channel: 'whatsapp', state: 'unsubscribed', source: 'customer' } },
            { id: 'push_410', label: 'Web Push 410 Gone', payload: { event: 'consent.updated', channel: 'web_push', state: 'unsubscribed', source: 'system' } },
        ],
    },
    {
        id: 'journey.step_completed',
        group: 'journeys',
        version: '1.0.0',
        description: 'Fired when a journey step finishes.',
        presets: [
            { id: 'email_step', label: 'Email step completed', payload: { event: 'journey.step_completed', step: 'send_email', status: 'done' } },
            { id: 'wait_step', label: 'Wait resumed', payload: { event: 'journey.step_completed', step: 'wait', status: 'done' } },
        ],
    },
    {
        id: 'whatsapp.status_changed',
        group: 'omnichannel',
        version: '1.0.0',
        description: 'Fired when a WhatsApp template or delivery status changes.',
        presets: [
            { id: 'approved', label: 'HSM approved', payload: { event: 'whatsapp.status_changed', template: 'order_shipped', status: 'approved' } },
            { id: 'rejected', label: 'HSM rejected', payload: { event: 'whatsapp.status_changed', template: 'order_shipped', status: 'rejected' } },
        ],
    },
    {
        id: 'webpush.pruned_410',
        group: 'omnichannel',
        version: '1.0.0',
        description: 'Fired after an expired Web Push endpoint is pruned.',
        presets: [
            { id: 'gone', label: '410 Gone pruned', payload: { event: 'webpush.pruned_410', pruned: 1, remaining: 12 } },
        ],
    },
    {
        id: 'sla.aimd_throttled',
        group: 'sla',
        version: '1.0.0',
        description: 'Fired when AIMD reduces a channel rate after 429/5xx errors.',
        presets: [
            { id: 'whatsapp', label: 'WhatsApp throttled', payload: { event: 'sla.aimd_throttled', channel: 'whatsapp', ratePercent: 45, lost: 0 } },
        ],
    },
];
export function getWebhookEvent(id) {
    return WEBHOOK_CATALOG.find((item) => item.id === id) ?? null;
}
