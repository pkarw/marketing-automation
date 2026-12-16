import type { StepChannel } from "./types.js";
export type StepParamField = {
    name: string;
    type: 'text' | 'textarea' | 'html' | 'number' | 'select' | 'boolean' | 'variants';
    required?: boolean;
    labelKey: string;
    defaultValue?: unknown;
    options?: Array<{
        value: string;
        labelKey: string;
    }>;
};
export type MarketingStepDefinition = {
    type: string;
    labelKey: string;
    descriptionKey: string;
    category: 'messaging' | 'timing' | 'crm' | 'branching' | 'integration';
    channel: StepChannel;
    /** Platform events emitted when this step executes (used by save-time cascade guard). */
    emitsEvents?: string[];
    fields: StepParamField[];
    validateParams?: (params: Record<string, unknown>) => string | null;
};
const BUILT_IN_STEPS: MarketingStepDefinition[] = [
    {
        type: 'send_email',
        labelKey: 'marketing_automation.step.send_email.label',
        descriptionKey: 'marketing_automation.step.send_email.description',
        category: 'messaging',
        channel: 'email',
        fields: [
            { name: 'subject', type: 'text', required: true, labelKey: 'marketing_automation.step.send_email.param.subject' },
            { name: 'html', type: 'html', required: true, labelKey: 'marketing_automation.step.send_email.param.html' },
            { name: 'trackOpens', type: 'boolean', defaultValue: true, labelKey: 'marketing_automation.step.send_email.param.trackOpens' },
            { name: 'trackClicks', type: 'boolean', defaultValue: true, labelKey: 'marketing_automation.step.send_email.param.trackClicks' },
        ],
        validateParams(params) {
            if (typeof params.subject !== 'string' || !params.subject.trim())
                return 'subject_required';
            if (typeof params.html !== 'string' || !params.html.trim())
                return 'html_required';
            return null;
        },
    },
    {
        type: 'wait',
        labelKey: 'marketing_automation.step.wait.label',
        descriptionKey: 'marketing_automation.step.wait.description',
        category: 'timing',
        channel: null,
        fields: [
            { name: 'durationMinutes', type: 'number', required: true, defaultValue: 1440, labelKey: 'marketing_automation.step.wait.param.durationMinutes' },
        ],
        validateParams(params) {
            const minutes = Number(params.durationMinutes);
            if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 365 * 24 * 60) {
                return 'invalid_wait_duration';
            }
            return null;
        },
    },
    {
        type: 'add_tag',
        labelKey: 'marketing_automation.step.add_tag.label',
        descriptionKey: 'marketing_automation.step.add_tag.description',
        category: 'crm',
        channel: null,
        emitsEvents: ['customers.tag.assigned'],
        fields: [
            { name: 'tagId', type: 'text', required: true, labelKey: 'marketing_automation.step.add_tag.param.tagId' },
        ],
        validateParams(params) {
            if (typeof params.tagId !== 'string' || !params.tagId.trim())
                return 'tag_id_required';
            return null;
        },
    },
    {
        type: 'add_points',
        labelKey: 'marketing_automation.step.add_points.label',
        descriptionKey: 'marketing_automation.step.add_points.description',
        category: 'crm',
        channel: null,
        emitsEvents: ['marketing_automation.score.changed'],
        fields: [
            { name: 'points', type: 'number', required: true, defaultValue: 10, labelKey: 'marketing_automation.step.add_points.param.points' },
            { name: 'reason', type: 'text', labelKey: 'marketing_automation.step.add_points.param.reason' },
        ],
        validateParams(params) {
            const points = Number(params.points);
            if (!Number.isInteger(points) || points === 0)
                return 'invalid_points';
            return null;
        },
    },
    {
        type: 'assign_owner',
        labelKey: 'marketing_automation.step.assign_owner.label',
        descriptionKey: 'marketing_automation.step.assign_owner.description',
        category: 'crm',
        channel: null,
        fields: [
            { name: 'ownerUserId', type: 'text', required: true, labelKey: 'marketing_automation.step.assign_owner.param.ownerUserId' },
        ],
        validateParams(params) {
            if (typeof params.ownerUserId !== 'string' || !params.ownerUserId.trim())
                return 'owner_required';
            return null;
        },
    },
    {
        type: 'split',
        labelKey: 'marketing_automation.step.split.label',
        descriptionKey: 'marketing_automation.step.split.description',
        category: 'branching',
        channel: null,
        fields: [
            { name: 'variants', type: 'variants', required: true, labelKey: 'marketing_automation.step.split.param.variants' },
        ],
        validateParams(params) {
            if (!Array.isArray(params.variants) || params.variants.length < 2)
                return 'split_min_two_variants';
            const seen = new Set<string>();
            for (const variant of params.variants) {
                if (!variant || typeof variant !== 'object')
                    return 'invalid_variant';
                const v = variant as Record<string, unknown>;
                if (typeof v.key !== 'string' || !v.key.trim())
                    return 'variant_key_required';
                if (seen.has(v.key.trim()))
                    return 'duplicate_variant_key';
                seen.add(v.key.trim());
                if (typeof v.weight !== 'number' || !Number.isFinite(v.weight) || v.weight <= 0)
                    return 'invalid_variant_weight';
                if (!Array.isArray(v.steps))
                    return 'variant_steps_required';
            }
            return null;
        },
    },
    {
        type: 'notify',
        labelKey: 'marketing_automation.step.notify.label',
        descriptionKey: 'marketing_automation.step.notify.description',
        category: 'integration',
        channel: null,
        fields: [
            { name: 'title', type: 'text', required: true, labelKey: 'marketing_automation.step.notify.param.title' },
            { name: 'body', type: 'textarea', required: true, labelKey: 'marketing_automation.step.notify.param.body' },
            { name: 'recipientUserId', type: 'text', labelKey: 'marketing_automation.step.notify.param.recipientUserId' },
        ],
        validateParams(params) {
            if (typeof params.title !== 'string' || !params.title.trim())
                return 'title_required';
            if (typeof params.body !== 'string' || !params.body.trim())
                return 'body_required';
            return null;
        },
    },
    {
        type: 'emit_signal',
        labelKey: 'marketing_automation.step.emit_signal.label',
        descriptionKey: 'marketing_automation.step.emit_signal.description',
        category: 'integration',
        channel: null,
        emitsEvents: ['marketing_automation.campaign.signalled'],
        fields: [
            { name: 'topic', type: 'text', required: true, labelKey: 'marketing_automation.step.emit_signal.param.topic' },
            { name: 'payload', type: 'textarea', labelKey: 'marketing_automation.step.emit_signal.param.payload' },
        ],
        validateParams(params) {
            if (typeof params.topic !== 'string' || !params.topic.trim())
                return 'topic_required';
            return null;
        },
    },
    {
        type: 'issue_referral',
        labelKey: 'marketing_automation.step.issue_referral.label',
        descriptionKey: 'marketing_automation.step.issue_referral.description',
        category: 'crm',
        channel: null,
        fields: [
            { name: 'prefix', type: 'text', defaultValue: 'REF', labelKey: 'marketing_automation.step.issue_referral.param.prefix' },
        ],
    },
    {
        type: 'nps_survey',
        labelKey: 'marketing_automation.step.nps_survey.label',
        descriptionKey: 'marketing_automation.step.nps_survey.description',
        category: 'messaging',
        channel: 'email',
        fields: [
            { name: 'subject', type: 'text', required: true, labelKey: 'marketing_automation.step.nps_survey.param.subject' },
            { name: 'question', type: 'textarea', required: true, labelKey: 'marketing_automation.step.nps_survey.param.question' },
        ],
        validateParams(params) {
            if (typeof params.subject !== 'string' || !params.subject.trim())
                return 'subject_required';
            if (typeof params.question !== 'string' || !params.question.trim())
                return 'question_required';
            return null;
        },
    },
];
const stepRegistry = new Map<string, MarketingStepDefinition>(BUILT_IN_STEPS.map((definition) => [definition.type, definition]));
export function registerMarketingStep(definition: MarketingStepDefinition): void {
    stepRegistry.set(definition.type, definition);
}
export function getStepDefinition(type: string): MarketingStepDefinition | undefined {
    return stepRegistry.get(type);
}
export function listStepDefinitions(): MarketingStepDefinition[] {
    return Array.from(stepRegistry.values());
}
