export type PlaybookIndustry = 'ecommerce' | 'b2b' | 'saas' | 'retail';
export type PlaybookChannel = 'email' | 'sms' | 'whatsapp' | 'web_push' | 'in_app';
export type PlaybookJourneyStep = {
    id: string;
    kind: 'trigger' | 'wait' | 'condition' | 'email' | 'sms' | 'whatsapp' | 'in_app';
    summary: string;
};
export type PlaybookSegment = {
    key: string;
    name: string;
    rule: string;
};
export type PlaybookTemplate = {
    key: string;
    name: string;
    channel: PlaybookChannel;
    subject: string;
    body: string;
};
export type PlaybookDefinition = {
    id: string;
    industry: PlaybookIndustry;
    goal: string;
    name: string;
    description: string;
    installSeconds: number;
    channels: PlaybookChannel[];
    journeys: Array<{
        key: string;
        name: string;
        steps: PlaybookJourneyStep[];
    }>;
    segments: PlaybookSegment[];
    templates: PlaybookTemplate[];
    utmCampaign: string;
};
const SAMPLE = { firstName: 'Anna Kowalska', order: '#1042' };
export const PLAYBOOK_CATALOG: PlaybookDefinition[] = [
    {
        id: 'ecommerce_abandoned_cart',
        industry: 'ecommerce',
        goal: 'recover_cart',
        name: 'E-commerce Abandoned Cart Recovery',
        description: 'Recover unpaid carts with email, SMS and optional WhatsApp reminders before the order is lost.',
        installSeconds: 35,
        channels: ['email', 'sms', 'whatsapp'],
        journeys: [{
                key: 'abandoned_cart',
                name: 'Abandoned cart recovery',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'Cart left unpaid' },
                    { id: 'w1', kind: 'wait', summary: 'Wait 2 hours' },
                    { id: 'c1', kind: 'condition', summary: 'Cart still unpaid' },
                    { id: 'e1', kind: 'email', summary: 'Send email “Your cart is waiting”' },
                ],
            }, {
                key: 'cart_sms',
                name: 'Cart SMS reminder',
                steps: [
                    { id: 't2', kind: 'trigger', summary: 'Cart still unpaid after email' },
                    { id: 's1', kind: 'sms', summary: 'Send SMS reminder' },
                ],
            }],
        segments: [
            { key: 'cart_open', name: 'Open carts', rule: 'Cart unpaid in the last 24 hours AND email consent granted' },
            { key: 'vip', name: 'VIP buyers', rule: 'Paid order total at least 1,500 in the last 180 days AND email consent granted' },
            { key: 'sms_ok', name: 'SMS reachable', rule: 'SMS consent granted AND a phone number is on file' },
        ],
        templates: [
            { key: 'cart_email', name: 'Your cart is waiting', channel: 'email', subject: 'Your cart is waiting', body: `Hi ${SAMPLE.firstName}, order ${SAMPLE.order} is still waiting.` },
            { key: 'cart_sms', name: 'Cart SMS', channel: 'sms', subject: '', body: `Hi ${SAMPLE.firstName}, your cart is waiting.` },
            { key: 'cart_wa', name: 'Cart WhatsApp', channel: 'whatsapp', subject: '', body: `Hi ${SAMPLE.firstName}, your cart is waiting.` },
            { key: 'cart_cross', name: 'Complete the look', channel: 'email', subject: 'Complete the look', body: `Hi ${SAMPLE.firstName}, finish order ${SAMPLE.order}.` },
        ],
        utmCampaign: 'playbook_abandoned_cart',
    },
    {
        id: 'ecommerce_post_purchase',
        industry: 'ecommerce',
        goal: 'cross_sell',
        name: 'E-commerce Post-Purchase Cross-Sell',
        description: 'Thank recent buyers, ask for a review and suggest a complementary product after payment.',
        installSeconds: 40,
        channels: ['email', 'in_app'],
        journeys: [{
                key: 'post_purchase',
                name: 'Post-purchase cross-sell',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'Order paid' },
                    { id: 'w1', kind: 'wait', summary: 'Wait 3 days' },
                    { id: 'e1', kind: 'email', summary: 'Ask for a review and suggest a complementary product' },
                ],
            }],
        segments: [
            { key: 'recent_buyers', name: 'Recent buyers', rule: 'Paid an order in the last 14 days' },
            { key: 'review_ok', name: 'Review eligible', rule: 'Email consent granted AND no review in 90 days' },
        ],
        templates: [
            { key: 'thanks', name: 'Thank you', channel: 'email', subject: 'Thank you for your order', body: `Hi ${SAMPLE.firstName}, order ${SAMPLE.order} is confirmed.` },
            { key: 'review', name: 'Review request', channel: 'email', subject: 'How did we do?', body: `Hi ${SAMPLE.firstName}, tell us about order ${SAMPLE.order}.` },
        ],
        utmCampaign: 'playbook_post_purchase',
    },
    {
        id: 'ecommerce_vip_winback',
        industry: 'ecommerce',
        goal: 'winback',
        name: 'E-commerce VIP Winback',
        description: 'Bring back high-value buyers who have not ordered in 90 days with a VIP offer.',
        installSeconds: 38,
        channels: ['email', 'sms'],
        journeys: [{
                key: 'vip_winback',
                name: 'VIP winback',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'VIP silent for 90 days' },
                    { id: 'e1', kind: 'email', summary: 'Send VIP winback offer' },
                ],
            }],
        segments: [{ key: 'vip_silent', name: 'Silent VIPs', rule: 'VIP AND no paid order in 90 days AND email consent granted' }],
        templates: [{ key: 'winback', name: 'VIP winback', channel: 'email', subject: 'We saved something for you', body: `Hi ${SAMPLE.firstName}, your VIP offer is ready.` }],
        utmCampaign: 'playbook_vip_winback',
    },
    {
        id: 'b2b_lead_nurture',
        industry: 'b2b',
        goal: 'nurture',
        name: 'B2B Lead Nurture',
        description: 'Score inbound B2B leads and nurture them until a sales owner takes over.',
        installSeconds: 45,
        channels: ['email', 'in_app'],
        journeys: [{
                key: 'lead_nurture',
                name: 'Lead nurture',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'Lead captured' },
                    { id: 'e1', kind: 'email', summary: 'Send nurture email 1' },
                    { id: 'w1', kind: 'wait', summary: 'Wait 3 days' },
                    { id: 'e2', kind: 'email', summary: 'Send nurture email 2' },
                ],
            }],
        segments: [
            { key: 'mql', name: 'Marketing qualified', rule: 'Lead score at least 40 AND email consent granted' },
            { key: 'new_leads', name: 'New leads', rule: 'Created in the last 7 days' },
        ],
        templates: [
            { key: 'nurture1', name: 'Nurture 1', channel: 'email', subject: 'A practical next step', body: `Hi ${SAMPLE.firstName}, here is a short guide.` },
            { key: 'nurture2', name: 'Nurture 2', channel: 'email', subject: 'Questions we hear most', body: `Hi ${SAMPLE.firstName}, here are the usual answers.` },
        ],
        utmCampaign: 'playbook_lead_nurture',
    },
    {
        id: 'b2b_quote_followup',
        industry: 'b2b',
        goal: 'quote',
        name: 'B2B Quote Follow-Up',
        description: 'Remind buyers about open quotes before they expire.',
        installSeconds: 42,
        channels: ['email'],
        journeys: [{
                key: 'quote_followup',
                name: 'Quote follow-up',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'Quote sent' },
                    { id: 'w1', kind: 'wait', summary: 'Wait 2 days' },
                    { id: 'e1', kind: 'email', summary: 'Remind about the open quote' },
                ],
            }],
        segments: [{ key: 'open_quotes', name: 'Open quotes', rule: 'Quote still open AND email consent granted' }],
        templates: [{ key: 'quote', name: 'Quote reminder', channel: 'email', subject: 'Your quote is waiting', body: `Hi ${SAMPLE.firstName}, quote ${SAMPLE.order} is still open.` }],
        utmCampaign: 'playbook_quote_followup',
    },
    {
        id: 'b2b_account_onboarding',
        industry: 'b2b',
        goal: 'onboarding',
        name: 'B2B Account Onboarding',
        description: 'Walk a newly created company account through the first order with email and in-app guidance.',
        installSeconds: 44,
        channels: ['email', 'in_app'],
        journeys: [{
                key: 'account_onboarding',
                name: 'Account onboarding',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'Company account created' },
                    { id: 'e1', kind: 'email', summary: 'Welcome the buying team' },
                ],
            }],
        segments: [{ key: 'new_accounts', name: 'New company accounts', rule: 'Company created in the last 14 days' }],
        templates: [{ key: 'welcome_b2b', name: 'B2B welcome', channel: 'email', subject: 'Welcome to your company account', body: `Hi ${SAMPLE.firstName}, your buying team is ready.` }],
        utmCampaign: 'playbook_account_onboarding',
    },
    {
        id: 'saas_trial_to_paid',
        industry: 'saas',
        goal: 'activation',
        name: 'SaaS Trial-to-Paid Activation',
        description: 'Activate trial users with a product checklist and a conversion offer before the trial ends.',
        installSeconds: 36,
        channels: ['email', 'in_app'],
        journeys: [{
                key: 'trial_activation',
                name: 'Trial activation',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'Trial started' },
                    { id: 'e1', kind: 'email', summary: 'Send activation checklist' },
                    { id: 'w1', kind: 'wait', summary: 'Wait 5 days' },
                    { id: 'e2', kind: 'email', summary: 'Send conversion offer' },
                ],
            }],
        segments: [{ key: 'trials', name: 'Active trials', rule: 'Trial started AND not converted' }],
        templates: [
            { key: 'trial1', name: 'Trial checklist', channel: 'email', subject: 'Your first week checklist', body: `Hi ${SAMPLE.firstName}, start with these three steps.` },
            { key: 'trial2', name: 'Trial offer', channel: 'email', subject: 'Keep your workspace', body: `Hi ${SAMPLE.firstName}, convert before the trial ends.` },
        ],
        utmCampaign: 'playbook_trial_to_paid',
    },
    {
        id: 'saas_churn_risk',
        industry: 'saas',
        goal: 'retention',
        name: 'SaaS Churn Risk Rescue',
        description: 'Reach paid accounts whose usage dropped before they cancel.',
        installSeconds: 40,
        channels: ['email', 'in_app'],
        journeys: [{
                key: 'churn_rescue',
                name: 'Churn rescue',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'Usage dropped' },
                    { id: 'e1', kind: 'email', summary: 'Offer a rescue conversation' },
                ],
            }],
        segments: [{ key: 'at_risk', name: 'At-risk accounts', rule: 'Usage down AND paid plan active' }],
        templates: [{ key: 'churn', name: 'Rescue note', channel: 'email', subject: 'Can we help you get value again?', body: `Hi ${SAMPLE.firstName}, we noticed a drop in usage.` }],
        utmCampaign: 'playbook_churn_risk',
    },
    {
        id: 'saas_feature_adoption',
        industry: 'saas',
        goal: 'adoption',
        name: 'SaaS Feature Adoption',
        description: 'Guide customers to an unused feature with an in-app banner and a follow-up email.',
        installSeconds: 34,
        channels: ['in_app', 'email'],
        journeys: [{
                key: 'feature_adoption',
                name: 'Feature adoption',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'Feature unused after 14 days' },
                    { id: 'i1', kind: 'in_app', summary: 'Show in-app adoption banner' },
                ],
            }],
        segments: [{ key: 'unused_feature', name: 'Feature unused', rule: 'Paid plan AND feature unused' }],
        templates: [{ key: 'adopt', name: 'Adoption banner', channel: 'in_app', subject: '', body: `Hi ${SAMPLE.firstName}, try the new workspace view.` }],
        utmCampaign: 'playbook_feature_adoption',
    },
    {
        id: 'retail_loyalty',
        industry: 'retail',
        goal: 'loyalty',
        name: 'Retail Loyalty and Coupons',
        description: 'Reward repeat retail buyers with a coupon and an in-app reminder after the third order.',
        installSeconds: 37,
        channels: ['email', 'in_app', 'sms'],
        journeys: [{
                key: 'loyalty_coupon',
                name: 'Loyalty coupon',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'Third paid order' },
                    { id: 'e1', kind: 'email', summary: 'Send loyalty coupon' },
                ],
            }],
        segments: [{ key: 'repeat', name: 'Repeat buyers', rule: 'At least 3 paid orders AND email consent granted' }],
        templates: [{ key: 'coupon', name: 'Loyalty coupon', channel: 'email', subject: 'A thank-you coupon', body: `Hi ${SAMPLE.firstName}, here is 15% off your next visit.` }],
        utmCampaign: 'playbook_retail_loyalty',
    },
    {
        id: 'retail_click_collect',
        industry: 'retail',
        goal: 'fulfillment',
        name: 'Retail Click and Collect',
        description: 'Remind customers to collect a ready order and follow up after pickup.',
        installSeconds: 33,
        channels: ['email', 'sms'],
        journeys: [{
                key: 'click_collect',
                name: 'Click and collect',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'Order ready for pickup' },
                    { id: 's1', kind: 'sms', summary: 'Send pickup reminder' },
                ],
            }],
        segments: [{ key: 'pickup', name: 'Ready for pickup', rule: 'Order ready AND SMS consent granted' }],
        templates: [{ key: 'pickup', name: 'Pickup reminder', channel: 'sms', subject: '', body: `Hi ${SAMPLE.firstName}, order ${SAMPLE.order} is ready to collect.` }],
        utmCampaign: 'playbook_click_collect',
    },
    {
        id: 'retail_store_reactivation',
        industry: 'retail',
        goal: 'winback',
        name: 'Retail Store Reactivation',
        description: 'Invite customers back after 60 days without a physical-store purchase.',
        installSeconds: 39,
        channels: ['email', 'sms'],
        journeys: [{
                key: 'store_reactivation',
                name: 'Store reactivation',
                steps: [
                    { id: 't1', kind: 'trigger', summary: 'No store visit in 60 days' },
                    { id: 'e1', kind: 'email', summary: 'Invite the customer back' },
                ],
            }],
        segments: [{ key: 'store_silent', name: 'Silent store customers', rule: 'Last store order older than 60 days' }],
        templates: [{ key: 'store', name: 'Store invite', channel: 'email', subject: 'We saved a visit offer', body: `Hi ${SAMPLE.firstName}, come back this week.` }],
        utmCampaign: 'playbook_store_reactivation',
    },
];
export function listPlaybooks(filter?: {
    industry?: PlaybookIndustry | 'all';
    goal?: string;
    channel?: PlaybookChannel | 'all';
    q?: string;
}): PlaybookDefinition[] {
    const q = filter?.q?.trim().toLowerCase() ?? '';
    return PLAYBOOK_CATALOG.filter((item) => {
        if (filter?.industry && filter.industry !== 'all' && item.industry !== filter.industry)
            return false;
        if (filter?.goal && filter.goal !== 'all' && item.goal !== filter.goal)
            return false;
        if (filter?.channel && filter.channel !== 'all' && !item.channels.includes(filter.channel))
            return false;
        if (q && !`${item.name} ${item.description}`.toLowerCase().includes(q))
            return false;
        return true;
    });
}
export function getPlaybook(id: string): PlaybookDefinition | null {
    return PLAYBOOK_CATALOG.find((item) => item.id === id) ?? null;
}
export function renderPlaybookPreview(playbook: PlaybookDefinition, brandName = 'Store') {
    return {
        journeys: playbook.journeys,
        segments: playbook.segments,
        templates: playbook.templates.map((template) => ({
            ...template,
            body: template.body.replaceAll('{{first_name}}', SAMPLE.firstName),
            brandName,
        })),
        utmCampaign: playbook.utmCampaign,
        draftFirst: true,
    };
}
export function channelReadiness(required: PlaybookChannel[], ready: Partial<Record<PlaybookChannel, boolean>>) {
    return required.map((channel) => ({
        channel,
        ready: ready[channel] === true || channel === 'email' || channel === 'in_app',
        optional: channel === 'whatsapp' || channel === 'web_push' || channel === 'sms',
    }));
}
