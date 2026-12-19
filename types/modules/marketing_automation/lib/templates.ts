import { PORTABLE_FORMAT_VERSION } from "./portable.js";
import type { PortableCampaign } from "./portable.js";
/**
 * Ready-made campaigns, in the same format an export produces.
 *
 * The gap these close is the one the setup checklist names: the difference between an installed module and a used
 * one. An operator who opens an empty canvas has to know what a good campaign looks like before they can build
 * one; an operator who opens a welcome sequence has to decide whether they agree with it, which is a far easier
 * question.
 *
 * **They are data, not code.** Each is a document the ordinary import path creates a campaign from, so every
 * save-time rule validates them and a template cannot be in a state an authored campaign could not be in. A test
 * pushes each one through the real schema.
 *
 * **No uuids anywhere**, and a test asserts it. A template with a tag id in it would carry a reference to a row
 * in whatever installation the template was written on — which is the same thing the import warns about, and a
 * shipped template has no excuse for needing the warning.
 *
 * Every one arrives DISABLED, with copy an operator is expected to rewrite. The copy is deliberately plain rather
 * than clever: a template that sounds like marketing somebody else wrote gets deleted, while one that sounds like
 * a first draft gets edited.
 */
export type CampaignTemplate = {
    /** Stable id, referenced by the UI and by the instantiate call. */
    id: string;
    labelKey: string;
    descriptionKey: string;
    /** What an operator needs in place for this to do anything — shown before they instantiate it. */
    requiresKey: string;
    document: PortableCampaign;
};
const welcome: CampaignTemplate = {
    id: 'welcome',
    labelKey: 'marketing_automation.template.welcome.label',
    descriptionKey: 'marketing_automation.template.welcome.description',
    requiresKey: 'marketing_automation.template.requires.emailChannel',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Welcome',
        description: 'Greets a new customer, then follows up two days later.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                {
                    id: 'welcome-email',
                    type: 'send_email',
                    params: {
                        subject: 'Welcome, {{customer.displayName}}',
                        bodyHtml: '<p>Thanks for signing up. Here is what we are about, and how to reach a person if you need one.</p>',
                    },
                },
                // Waits are counted in MINUTES, which is the engine's unit — two days.
                { id: 'welcome-wait', type: 'wait', params: { minutes: 2880 } },
                {
                    id: 'welcome-followup',
                    type: 'send_email',
                    params: {
                        subject: 'Anything we can help with?',
                        bodyHtml: '<p>You signed up a couple of days ago. If you were looking for something specific, reply to this and a person will read it.</p>',
                    },
                },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'customers.person.created' }],
    },
};
const winBack: CampaignTemplate = {
    id: 'win_back',
    labelKey: 'marketing_automation.template.winBack.label',
    descriptionKey: 'marketing_automation.template.winBack.description',
    requiresKey: 'marketing_automation.template.requires.emailChannel',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Win back',
        description: 'Reaches customers who have bought before and not for a while.',
        definition: {
            version: 1,
            /**
             * `orders.count >= 1` is not decoration.
             *
             * Without it, `daysSinceLast` is ABSENT for somebody who never ordered, and the audience would be asking a
             * question about a key that is not there. It also states the intent: this campaign is for lapsed CUSTOMERS,
             * not for everybody who ever registered.
             */
            audience: {
                operator: 'AND',
                rules: [
                    { field: 'orders.count', operator: '>=', value: 1 },
                    { field: 'orders.daysSinceLast', operator: '>=', value: 90 },
                ],
            },
            steps: [
                {
                    id: 'win-back-email',
                    type: 'send_email',
                    params: {
                        subject: 'It has been a while',
                        bodyHtml: '<p>You bought from us a few months ago. Here is what has changed since, and what we still have.</p>{{recommendations}}',
                    },
                },
            ],
        },
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'customers', sweepParams: {}, reentryAfterDays: 180 }],
    },
};
const reviewRequest: CampaignTemplate = {
    id: 'review_request',
    labelKey: 'marketing_automation.template.reviewRequest.label',
    descriptionKey: 'marketing_automation.template.reviewRequest.description',
    requiresKey: 'marketing_automation.template.requires.emailChannel',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Review request',
        description: 'Asks for a review a week after an order was delivered.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                {
                    id: 'review-email',
                    type: 'send_email',
                    params: {
                        subject: 'How was order {{trigger.orderNumber}}?',
                        bodyHtml: '<p>Your order arrived about a week ago. If you have two minutes, telling other people what you thought helps more than anything we could write ourselves.</p>',
                    },
                },
            ],
        },
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'fulfilled_orders', sweepParams: { withinDays: 7 }, reentryAfterDays: null }],
    },
};
const npsFollowUp: CampaignTemplate = {
    id: 'nps_follow_up',
    labelKey: 'marketing_automation.template.nps.label',
    descriptionKey: 'marketing_automation.template.nps.description',
    requiresKey: 'marketing_automation.template.requires.emailChannel',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Satisfaction check',
        description: 'Asks how likely somebody is to recommend the shop, and tells a person when the answer is poor.',
        definition: {
            version: 1,
            audience: { operator: 'AND', rules: [{ field: 'orders.count', operator: '>=', value: 1 }] },
            steps: [
                {
                    id: 'nps-ask',
                    type: 'nps_survey',
                    params: {
                        subject: 'One question, no form',
                        question: 'How likely are you to recommend us to somebody you know?',
                    },
                },
                { id: 'nps-wait', type: 'wait', params: { minutes: 4320 } },
                {
                    id: 'nps-escalate',
                    type: 'notify',
                    params: {
                        audience: 'owner',
                        /**
                         * The step decides who to tell; this sentence is what they read. Written to be actionable rather
                         * than informative, because a notification nobody acts on trains people to ignore the next one.
                         */
                        message: '{{customer.displayName}} answered {{survey.nps}} out of 10. Worth a call.',
                        severity: 'warning',
                    },
                },
            ],
        },
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'customers', sweepParams: {}, reentryAfterDays: 365 }],
    },
};
const reorder: CampaignTemplate = {
    id: 'reorder',
    labelKey: 'marketing_automation.template.reorder.label',
    descriptionKey: 'marketing_automation.template.reorder.description',
    requiresKey: 'marketing_automation.template.requires.repeatPurchases',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Time to reorder',
        description: 'Reminds a customer when something they buy regularly is due.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                {
                    id: 'reorder-email',
                    type: 'send_email',
                    params: {
                        subject: 'Running low on {{trigger.sku}}?',
                        // The cycle in the copy is what makes this feel observed rather than guessed.
                        bodyHtml: '<p>You usually buy this about every {{trigger.cycleDays}} days, and it has been {{trigger.daysSinceLast}}. Here it is again if you need it.</p>',
                    },
                },
            ],
        },
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'reorder_due', sweepParams: { withinDays: 10 }, reentryAfterDays: null }],
    },
};
const birthday: CampaignTemplate = {
    id: 'birthday',
    labelKey: 'marketing_automation.template.birthday.label',
    descriptionKey: 'marketing_automation.template.birthday.description',
    requiresKey: 'marketing_automation.template.requires.birthDate',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Birthday',
        description: 'Sends a greeting on the day, once a year.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                {
                    id: 'birthday-email',
                    type: 'send_email',
                    params: {
                        subject: 'Happy birthday, {{customer.displayName}}',
                        bodyHtml: '<p>Have a good one from all of us.</p>',
                    },
                },
            ],
        },
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'birthdays', sweepParams: { withinDays: 0 }, reentryAfterDays: null }],
    },
};
const abPromo: CampaignTemplate = {
    id: 'ab_promo',
    labelKey: 'marketing_automation.template.abPromo.label',
    descriptionKey: 'marketing_automation.template.abPromo.description',
    requiresKey: 'marketing_automation.template.requires.emailChannel',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'A/B promotion test',
        description: 'Announces a promotion, then tests two offers against each other.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                {
                    id: 'ab-announce',
                    type: 'send_email',
                    params: {
                        subject: 'Something new for you, {{customer.displayName}}',
                        bodyHtml: '<p>We are trying two offers. You will see one of them next.</p>',
                    },
                },
                {
                    id: 'ab-split',
                    type: 'split',
                    params: {
                        variants: [
                            {
                                key: 'a',
                                weight: 1,
                                label: '10% off',
                                steps: [{
                                        id: 'ab-offer-a',
                                        type: 'send_email',
                                        params: {
                                            subject: '10% off, this week',
                                            bodyHtml: '<p>Here is 10% off your next order. It is one of two offers we are testing.</p>',
                                        },
                                    }],
                            },
                            {
                                key: 'b',
                                weight: 1,
                                label: 'Free shipping',
                                steps: [{
                                        id: 'ab-offer-b',
                                        type: 'send_email',
                                        params: {
                                            subject: 'Free shipping, this week',
                                            bodyHtml: '<p>Shipping is on us this week. It is one of two offers we are testing.</p>',
                                        },
                                    }],
                            },
                        ],
                    },
                },
                {
                    id: 'ab-thanks',
                    type: 'send_email',
                    params: {
                        subject: 'Thanks for taking a look',
                        bodyHtml: '<p>Whichever offer you saw, thank you for reading. Reply if you want a person instead.</p>',
                    },
                },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'customers.tag.assigned' }],
    },
};
const postPurchase: CampaignTemplate = {
    id: 'post_purchase',
    labelKey: 'marketing_automation.template.postPurchase.label',
    descriptionKey: 'marketing_automation.template.postPurchase.description',
    requiresKey: 'marketing_automation.template.requires.emailChannel',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'After the purchase',
        description: 'Asks for a review, then an NPS score, then shares a referral code.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                { id: 'post-wait-review', type: 'wait', params: { minutes: 4320 } },
                {
                    id: 'post-review',
                    type: 'send_email',
                    params: {
                        subject: 'How was your order?',
                        bodyHtml: '<p>It has been a few days. If you have a minute, telling other people what you thought helps more than anything we could write.</p>',
                    },
                },
                { id: 'post-wait-nps', type: 'wait', params: { minutes: 5760 } },
                {
                    id: 'post-nps',
                    type: 'nps_survey',
                    params: {
                        subject: 'One question',
                        question: 'How likely are you to recommend us to somebody you know?',
                    },
                },
                { id: 'post-referral', type: 'issue_referral_code', params: {} },
                {
                    id: 'post-referral-email',
                    type: 'send_email',
                    params: {
                        subject: 'A code for someone you like',
                        bodyHtml: '<p>Your code is {{referral.code}}. Share it with somebody who would like what you bought.</p>',
                    },
                },
            ],
        },
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'fulfilled_orders', sweepParams: { withinDays: 3 }, reentryAfterDays: null }],
    },
};
const closedLostWinBack: CampaignTemplate = {
    id: 'closed_lost_winback',
    labelKey: 'marketing_automation.template.closed_lost_winback.label',
    descriptionKey: 'marketing_automation.template.closed_lost_winback.description',
    requiresKey: 'marketing_automation.template.requires.emailChannel',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Closed-lost win-back',
        description: 'Waits after a lost deal, then writes if there is still no open deal.',
        definition: {
            version: 1,
            audience: null,
            sendPolicy: { frequencyCap: null, quietHours: null, optimizeSendTime: false, sendHour: null, pauseOnOpenDeal: true },
            exitCriteria: { pauseOnOpenDeal: true },
            steps: [
                { id: 'winback-wait', type: 'wait', params: { minutes: 86400 } },
                {
                    id: 'winback-open',
                    type: 'if_else',
                    params: {
                        condition: { field: 'deals.openCount', operator: '=', value: 0 },
                        yesSteps: [
                            {
                                id: 'winback-email',
                                type: 'send_email',
                                params: {
                                    subject: 'What changed since we last spoke',
                                    bodyHtml: '<p>Hello {{customer.displayName}}. A lot has moved on since the deal closed. If the timing is better now, reply and a person will pick it up.</p>',
                                },
                            },
                        ],
                        noSteps: [],
                    },
                },
                {
                    id: 'winback-task',
                    type: 'create_task',
                    params: { title: 'Lost deal came back — call {{customer.displayName}}', dueOffsetDays: 1, priority: 'high' },
                },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'customers.deal.lost' }],
    },
};
const closedWonOnboarding: CampaignTemplate = {
    id: 'closed_won_onboarding',
    labelKey: 'marketing_automation.template.closed_won_onboarding.label',
    descriptionKey: 'marketing_automation.template.closed_won_onboarding.description',
    requiresKey: 'marketing_automation.template.requires.emailChannel',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Closed-won onboarding',
        description: 'Welcomes a won deal and books a kickoff. Service mail, so an open upsell deal does not hold it.',
        definition: {
            version: 1,
            audience: null,
            sendPolicy: { frequencyCap: null, quietHours: null, optimizeSendTime: false, sendHour: null, pauseOnOpenDeal: false },
            steps: [
                {
                    id: 'won-welcome',
                    type: 'send_email',
                    params: {
                        subject: 'Welcome aboard, {{customer.displayName}}',
                        bodyHtml: '<p>The deal is won. Here is how the first week usually goes, and who to write if you need a person.</p>',
                    },
                },
                {
                    id: 'won-task',
                    type: 'create_task',
                    params: { title: 'Kickoff call with {{customer.displayName}}', dueOffsetDays: 3, priority: 'high' },
                },
                { id: 'won-wait', type: 'wait', params: { minutes: 10080 } },
                {
                    id: 'won-resources',
                    type: 'send_email',
                    params: {
                        subject: 'A few things that help in week one',
                        bodyHtml: '<p>The questions we hear most, and where the answers live.</p>',
                    },
                },
                { id: 'won-nps-wait', type: 'wait', params: { minutes: 30240 } },
                {
                    id: 'won-nps',
                    type: 'nps_survey',
                    params: { subject: 'How is the start going?', question: 'How likely are you to recommend us after the first weeks?' },
                },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'customers.deal.won' }],
    },
};
const replenishment: CampaignTemplate = {
    id: 'replenishment',
    labelKey: 'marketing_automation.template.replenishment.label',
    descriptionKey: 'marketing_automation.template.replenishment.description',
    requiresKey: 'marketing_automation.template.requires.repeatPurchases',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Replenishment',
        description: 'Reminds a customer when a repeat purchase is due, then follows up if they have not ordered.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                {
                    id: 'replenish-email',
                    type: 'send_email',
                    params: {
                        subject: 'Time to restock {{trigger.sku}}?',
                        bodyHtml: '<p>You usually buy this about every {{trigger.cycleDays}} days. Here it is again if you need it.</p>',
                    },
                },
                { id: 'replenish-wait', type: 'wait', params: { minutes: 4320 } },
                {
                    id: 'replenish-email-2',
                    type: 'send_email',
                    params: {
                        subject: 'Still need {{trigger.sku}}?',
                        bodyHtml: '<p>A short reminder in case the first note arrived at a busy moment.</p>',
                    },
                },
            ],
        },
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'reorder_due', sweepParams: { withinDays: 10 }, reentryAfterDays: null }],
    },
};
const crossSell: CampaignTemplate = {
    id: 'cross_sell',
    labelKey: 'marketing_automation.template.cross_sell.label',
    descriptionKey: 'marketing_automation.template.cross_sell.description',
    requiresKey: 'marketing_automation.template.requires.emailChannel',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Post-purchase cross-sell',
        description: 'Waits five days after an order is confirmed, then suggests related products.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                { id: 'cross-wait', type: 'wait', params: { minutes: 7200 } },
                {
                    id: 'cross-email',
                    type: 'send_email',
                    params: {
                        subject: 'Goes well with your last order',
                        bodyHtml: '<p>People who bought what you bought often add one of these next. Only in-stock items are shown.</p>{{recommendations}}',
                    },
                },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'sales.order.confirmed' }],
    },
};
const abandonedCart: CampaignTemplate = {
    id: 'abandoned_cart',
    labelKey: 'marketing_automation.template.abandoned_cart.label',
    descriptionKey: 'marketing_automation.template.abandoned_cart.description',
    requiresKey: 'marketing_automation.template.requires.cart',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Abandoned Cart Recovery',
        description: 'Reminds a shopper about an open cart, then offers a one-to-one code if it is still open.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                { id: 'cart-wait-1', type: 'wait', params: { minutes: 60 } },
                { id: 'cart-email-1', type: 'send_email', params: { subject: 'Your cart is still waiting', bodyHtml: '<p>The items you chose are still in your cart.</p>' } },
                { id: 'cart-wait-2', type: 'wait', params: { minutes: 1380 } },
                {
                    id: 'cart-issue',
                    type: 'issue_promotion_code',
                    params: { promotionId: null, prefix: 'SAVE', randomLength: 6, expiresInMinutes: 2880, maxUsesPerCustomer: 1, dedupe: true, exhaustedPolicy: 'skip' },
                },
                { id: 'cart-email-2', type: 'send_email', params: { subject: 'A personal code for your cart', bodyHtml: '<p>Use your personal code before it expires.</p>' } },
                { id: 'cart-portal', type: 'send_portal_message', params: { title: 'Your cart is waiting', body: 'Use your personal code before it expires.', placement: 'dashboard', variant: 'card' } },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'cart.cart.abandoned' }],
    },
};
const failedCheckout: CampaignTemplate = {
    id: 'failed_checkout',
    labelKey: 'marketing_automation.template.failed_checkout.label',
    descriptionKey: 'marketing_automation.template.failed_checkout.description',
    requiresKey: 'marketing_automation.template.requires.checkout',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Failed Checkout Recovery',
        description: 'Waits for a retry, then offers a calm payment reminder.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                { id: 'pay-wait', type: 'wait', params: { minutes: 15 } },
                { id: 'pay-email', type: 'send_email', params: { subject: 'Your payment did not go through', bodyHtml: '<p>Your cart is still waiting. You can return to payment when you are ready.</p>' } },
                { id: 'pay-push', type: 'notify_staff_push', params: { title: 'Failed checkout needs a look', body: 'A customer payment failed. Open the person card to help.', recipient: 'crm_owner', urgency: 'normal' } },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'checkout.transaction.failed' }],
    },
};
const b2bCartApproval: CampaignTemplate = {
    id: 'b2b_cart_approval',
    labelKey: 'marketing_automation.template.b2b_cart_approval.label',
    descriptionKey: 'marketing_automation.template.b2b_cart_approval.description',
    requiresKey: 'marketing_automation.template.requires.cart',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'B2B Cart Approval Nudge',
        description: 'Reminds a buyer that a cart is waiting for approval.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                { id: 'approve-wait', type: 'wait', params: { minutes: 1440 } },
                { id: 'approve-portal', type: 'send_portal_message', params: { title: 'A cart is waiting for approval', body: 'Open the portal to review and approve the cart.', placement: 'dashboard', variant: 'info', isServiceNotice: true } },
                { id: 'approve-email', type: 'send_email', params: { subject: 'A cart is waiting for approval', bodyHtml: '<p>A reserved cart is waiting for your approval.</p>' } },
                { id: 'approve-wait-2', type: 'wait', params: { minutes: 2880 } },
                { id: 'approve-push', type: 'notify_staff_push', params: { title: 'B2B cart still waiting', body: 'A cart approval is still open. Open the company card.', recipient: 'crm_owner' } },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'cart.approval.requested' }],
    },
};
const postDeliveryReview: CampaignTemplate = {
    id: 'post_delivery_review',
    labelKey: 'marketing_automation.template.post_delivery_review.label',
    descriptionKey: 'marketing_automation.template.post_delivery_review.description',
    requiresKey: 'marketing_automation.template.requires.shipping',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Post-Delivery Review & Care',
        description: 'Asks for a review five days after delivery, unless a service case is open.',
        definition: {
            version: 1,
            audience: null,
            sendPolicy: { frequencyCap: null, quietHours: null, optimizeSendTime: false, sendHour: null, serviceGuard: true, serviceGuardHoldDays: 14, serviceGuardBehavior: 'hold' },
            steps: [
                { id: 'review-wait', type: 'wait', params: { minutes: 7200 } },
                { id: 'review-email', type: 'send_email', params: { subject: 'How did your delivery go?', bodyHtml: '<p>We would like to hear how the order arrived and whether anything needs attention.</p>' } },
                { id: 'review-portal', type: 'send_portal_message', params: { title: 'How did your delivery go?', body: 'Share a short note about your order.', placement: 'dashboard', variant: 'info', isServiceNotice: true } },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'shipping_carriers.shipment.delivered' }],
    },
};
const expiringQuote: CampaignTemplate = {
    id: 'expiring_quote',
    labelKey: 'marketing_automation.template.expiring_quote.label',
    descriptionKey: 'marketing_automation.template.expiring_quote.description',
    requiresKey: 'marketing_automation.template.requires.sales',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Expiring Quote Reminder',
        description: 'Reminds a buyer and their owner that a quote is about to expire.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                { id: 'quote-email', type: 'send_email', params: { subject: 'Your quote expires soon', bodyHtml: '<p>Your quote is still open. You can review it in the customer portal.</p>' } },
                { id: 'quote-portal', type: 'send_portal_message', params: { title: 'Your quote expires soon', body: 'Open the quote in the portal if you have questions.', placement: 'dashboard', variant: 'info', isServiceNotice: true } },
                { id: 'quote-push', type: 'notify_staff_push', params: { title: 'Quote expiring', body: 'A quote is about to expire. Open the deal.', recipient: 'crm_owner', urgency: 'normal' } },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'sales.quote.expiring' }],
    },
};
const creditLimitAlert: CampaignTemplate = {
    id: 'credit_limit_alert',
    labelKey: 'marketing_automation.template.credit_limit_alert.label',
    descriptionKey: 'marketing_automation.template.credit_limit_alert.description',
    requiresKey: 'marketing_automation.template.requires.customerGroups',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Credit Limit Alert',
        description: 'Alerts the owner and the customer when a credit limit is exceeded.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                { id: 'credit-push', type: 'notify_staff_push', params: { title: 'Credit limit exceeded', body: 'A company exceeded its credit limit. Open the company card.', recipient: 'crm_owner', urgency: 'urgent' } },
                { id: 'credit-portal', type: 'send_portal_message', params: { title: 'Credit limit reached', body: 'Your account reached its credit limit. Your account owner can help.', placement: 'dashboard', variant: 'info', isServiceNotice: true } },
                { id: 'credit-note', type: 'add_note', params: { body: 'Credit limit exceeded. Owner notified.' } },
            ],
        },
        triggers: [{ kind: 'event', eventId: 'customer_groups.credit.limit_exceeded' }],
    },
};
const quoteFollowupB2b: CampaignTemplate = {
    id: 'b2b_quote_followup',
    labelKey: 'marketing_automation.v09.template.quoteFollowup.label',
    descriptionKey: 'marketing_automation.v09.template.quoteFollowup.description',
    requiresKey: 'marketing_automation.template.requires.sales',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'B2B Quote Follow-Up and Expiry',
        description: 'Reminds a buyer before a quote expires and alerts the owner if they open it.',
        definition: {
            version: 1,
            audience: null,
            sendPolicy: { frequencyCap: null, quietHours: null, optimizeSendTime: false, sendHour: null, invoiceGuardBypass: false },
            steps: [
                { id: 'quote-email', type: 'send_email', params: { subject: 'Your quote expires soon', bodyHtml: '<p>Your quote is still open. Review the live quote summary and accept it online.</p>' } },
                { id: 'quote-wait', type: 'wait', params: { minutes: 1440 } },
                { id: 'quote-push', type: 'notify_staff_push', params: { title: 'Quote still open', body: 'A buyer still has an open quote. Call them now.', recipient: 'crm_owner', urgency: 'normal' } },
            ],
        },
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'expiring_quotes', reentryAfterDays: 7 }],
    },
};
const softDunning: CampaignTemplate = {
    id: 'soft_invoice_dunning',
    labelKey: 'marketing_automation.v09.template.softDunning.label',
    descriptionKey: 'marketing_automation.v09.template.softDunning.description',
    requiresKey: 'marketing_automation.template.requires.sales',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Soft Invoice Dunning',
        description: 'Sends polite payment reminders. This journey bypasses Overdue Invoice Guard.',
        definition: {
            version: 1,
            audience: null,
            sendPolicy: { frequencyCap: null, quietHours: null, optimizeSendTime: false, sendHour: null, invoiceGuardBypass: true },
            steps: [
                { id: 'dunning-email', type: 'send_email', params: { subject: 'Friendly reminder about your invoice', bodyHtml: '<p>This is a polite reminder that an invoice is past its due date. The live invoice status is included below.</p>' } },
                { id: 'dunning-wait', type: 'wait', params: { minutes: 10080 } },
                { id: 'dunning-portal', type: 'send_portal_message', params: { title: 'Invoice reminder', body: 'An invoice is still outstanding. Your account team can help.', placement: 'dashboard', variant: 'info', isServiceNotice: true } },
            ],
        },
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'overdue_invoices', reentryAfterDays: 14 }],
    },
};
const recurringRenewal: CampaignTemplate = {
    id: 'recurring_order_renewal',
    labelKey: 'marketing_automation.v09.template.recurring.label',
    descriptionKey: 'marketing_automation.v09.template.recurring.description',
    requiresKey: 'marketing_automation.template.requires.sales',
    document: {
        formatVersion: PORTABLE_FORMAT_VERSION,
        name: 'Recurring Order Renewal and Retention',
        description: 'Warns before the next recurring invoice and follows a cancellation request.',
        definition: {
            version: 1,
            audience: null,
            steps: [
                { id: 'renewal-email', type: 'send_email', params: { subject: 'Your recurring order renews soon', bodyHtml: '<p>Your recurring order is due to renew. Review the live renewal summary in this message.</p>' } },
            ],
        },
        triggers: [{ kind: 'schedule', scheduleValue: '1d', sweepSource: 'recurring_renewals', reentryAfterDays: 20 }],
    },
};
export const CAMPAIGN_TEMPLATES: CampaignTemplate[] = [
    welcome,
    winBack,
    reviewRequest,
    npsFollowUp,
    reorder,
    birthday,
    abPromo,
    postPurchase,
    closedLostWinBack,
    closedWonOnboarding,
    replenishment,
    crossSell,
    abandonedCart,
    failedCheckout,
    b2bCartApproval,
    postDeliveryReview,
    expiringQuote,
    creditLimitAlert,
    quoteFollowupB2b,
    softDunning,
    recurringRenewal,
];
export function findCampaignTemplate(id: string): CampaignTemplate | undefined {
    return CAMPAIGN_TEMPLATES.find((template) => template.id === id);
}
/**
 * Step parameters that hold words a customer reads, per step type.
 *
 * Listed rather than inferred: a step's params are an open record, so substituting every string in them would
 * eventually translate a sku, a tag name or a template placeholder. These five are the copy.
 */
const TRANSLATABLE_PARAMS: Record<string, readonly string[]> = {
    send_email: ['subject', 'bodyHtml'],
    nps_survey: ['subject', 'question'],
    notify: ['message'],
    send_portal_message: ['title', 'body'],
    notify_staff_push: ['title', 'body'],
    add_note: ['body'],
};
/** `marketing_automation.template.welcome.copy.welcome-email.subject` and friends. */
function copyKey(templateId: string, ...parts: string[]): string {
    return `marketing_automation.template.${templateId}.copy.${parts.join('.')}`;
}
/**
 * The same template with its customer-facing words in the reader's language.
 *
 * The documents carry English literals because they are portable documents first — an export of one has to be
 * importable anywhere, and a dictionary key in a `subject` would arrive at the other installation as the literal
 * string `marketing_automation.…`. So the English stays in the document and a translation is layered over it
 * here, keyed by template and step id, with the literal as the fallback. A locale that has not been written yet
 * therefore yields the English template rather than an empty subject line.
 *
 * Pure on purpose: it takes the translate function rather than importing one, so it stays testable and usable
 * from either side of the request.
 */
export function localizeCampaignTemplate(template: CampaignTemplate, translate: (key: string, fallback: string) => string): CampaignTemplate {
    const document = template.document;
    const localizeSteps = (steps: PortableCampaign['definition']['steps'], depth: number): PortableCampaign['definition']['steps'] => {
        if (depth > 5)
            return steps;
        return steps.map((step) => {
            const fields = TRANSLATABLE_PARAMS[step.type as string];
            const params = step.params as Record<string, unknown> | undefined;
            let nextParams = params;
            if (fields && params) {
                nextParams = { ...params };
                for (const field of fields) {
                    const current = params[field];
                    if (typeof current !== 'string' || current.length === 0)
                        continue;
                    nextParams[field] = translate(copyKey(template.id, String(step.id), field), current);
                }
            }
            const variants = (params as {
                variants?: Array<{
                    steps?: PortableCampaign['definition']['steps'];
                }>;
            } | undefined)?.variants;
            const nextVariants = Array.isArray(variants)
                ? variants.map((variant) => (Array.isArray(variant.steps) ? { ...variant, steps: localizeSteps(variant.steps, depth + 1) } : variant))
                : undefined;
            if (nextVariants) {
                nextParams = { ...(nextParams ?? params), variants: nextVariants };
            }
            return {
                ...step,
                ...(nextParams ? { params: nextParams } : {}),
            } as typeof step;
        });
    };
    return {
        ...template,
        document: {
            ...document,
            name: translate(copyKey(template.id, 'name'), document.name),
            description: document.description
                ? translate(copyKey(template.id, 'description'), document.description)
                : document.description,
            definition: { ...document.definition, steps: localizeSteps(document.definition.steps, 0) },
        },
    };
}
