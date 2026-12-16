import { z } from "zod";
import type { CampaignStep, ConditionExpression } from "./engine/types.js";
export { validateCampaignGraph, validateScoreRuleExpression, type GraphValidationIssue, } from "./engine/graph-validation.js";
const comparisonOperatorSchema = z.enum([
    'eq',
    'neq',
    'gt',
    'gte',
    'lt',
    'lte',
    'in',
    'not_in',
    'contains',
    'not_contains',
    'starts_with',
    'ends_with',
    'is_empty',
    'is_not_empty',
]);
export const conditionExpressionSchema: z.ZodType<ConditionExpression> = z.lazy(() => z.union([
    z.object({
        field: z.string().min(1),
        operator: comparisonOperatorSchema,
        value: z.unknown().optional(),
    }),
    z.object({
        combinator: z.enum(['AND', 'OR']),
        not: z.boolean().optional(),
        rules: z.array(conditionExpressionSchema),
    }),
]));
export const triggerSpecSchema = z.discriminatedUnion('kind', [
    z.object({
        kind: z.literal('event'),
        eventId: z.string().min(1),
        reentryAfterDays: z.number().int().min(0).max(3650).nullable().optional(),
    }),
    z.object({
        kind: z.literal('schedule'),
        scheduleValue: z.string().min(1),
        sweepSource: z.string().min(1),
        sweepParams: z.record(z.string(), z.unknown()).nullable().optional(),
        reentryAfterDays: z.number().int().min(0).max(3650).nullable().optional(),
    }),
]);
export const campaignStepSchema: z.ZodType<CampaignStep> = z.object({
    id: z.string().min(1),
    type: z.string().min(1),
    label: z.string().optional(),
    params: z.record(z.string(), z.unknown()).default({}),
});
export const sendPolicySchema = z.object({
    quietHoursStart: z.number().int().min(0).max(23).nullable().optional(),
    quietHoursEnd: z.number().int().min(0).max(23).nullable().optional(),
    timeZone: z.string().min(1).nullable().optional(),
    maxMessagesPerDay: z.number().int().min(0).max(100).nullable().optional(),
    maxMessagesPerWeek: z.number().int().min(0).max(500).nullable().optional(),
    usePreferredSendHour: z.boolean().optional(),
});
export const campaignDefinitionSchema = z.object({
    audience: conditionExpressionSchema.nullable().optional(),
    steps: z.array(campaignStepSchema).default([]),
    reentryPolicy: z.enum(['unlimited', 'once', 'cooldown']).default('once'),
    reentryCooldownDays: z.number().int().min(1).max(3650).nullable().optional(),
    sendPolicy: sendPolicySchema.optional(),
    layout: z.record(z.string(), z.object({ x: z.number(), y: z.number() })).optional(),
});
export const campaignCreateSchema = z.object({
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).nullable().optional(),
    triggers: z.array(triggerSpecSchema).default([]),
    definition: campaignDefinitionSchema.optional(),
});
export const saveGraphSchema = z.object({
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).nullable().optional(),
    triggers: z.array(triggerSpecSchema),
    definition: campaignDefinitionSchema,
    note: z.string().trim().max(500).optional(),
});
export const toggleEnabledSchema = z.object({
    isEnabled: z.boolean(),
});
export const consentDecisionSchema = z.object({
    subjectEntityId: z.string().uuid(),
    channel: z.enum(['email', 'sms', 'push']).default('email'),
    state: z.enum(['subscribed', 'unsubscribed']),
    reason: z.string().trim().max(500).nullable().optional(),
    source: z.enum(['customer', 'operator', 'import']).default('operator'),
});
export const segmentSchema = z.object({
    slug: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .regex(/^[a-z0-9][a-z0-9_-]*$/, 'slug_invalid'),
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).nullable().optional(),
    expression: conditionExpressionSchema.nullable().optional(),
});
export const scoreRuleSchema = z.object({
    name: z.string().trim().min(1).max(200),
    description: z.string().trim().max(2000).nullable().optional(),
    points: z.number().int().refine((v) => v !== 0, 'points_non_zero'),
    expression: conditionExpressionSchema.nullable().optional(),
    isEnabled: z.boolean().default(true),
});
export const contentBlockSchema = z.object({
    key: z
        .string()
        .trim()
        .min(1)
        .max(100)
        .regex(/^[a-z0-9][a-z0-9_-]*$/, 'block_key_invalid'),
    name: z.string().trim().min(1).max(200),
    html: z.string().min(1),
});
export const inboundHookSchema = z.object({
    name: z.string().trim().min(1).max(200),
    campaignId: z.string().uuid(),
});
