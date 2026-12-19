import { z } from "zod";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { issuePromotionCoupon } from "../lib/coupons.js";
import { ISSUE_PROMOTION_CODE_DEFAULTS } from "../lib/engine/coupon-code.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { AutomationContext } from "../lib/engine/types.js";
import type { StepDeps } from "./deps.js";
export const issuePromotionCodeParamsSchema = z.object({
    promotionId: z.string().uuid().nullable().optional(),
    prefix: z.string().max(12).optional(),
    randomLength: z.union([z.literal(5), z.literal(6), z.literal(8)]).optional(),
    expiresInMinutes: z.number().int().positive().max(60 * 24 * 90).optional(),
    maxUsesPerCustomer: z.number().int().min(1).max(10).optional(),
    dedupe: z.boolean().optional(),
    exhaustedPolicy: z.enum(['skip', 'stop']).optional(),
});
export const issuePromotionCodeStep: StepHandler<StepDeps> = {
    type: 'issue_promotion_code',
    labelKey: 'marketing_automation.step.issue_promotion_code.label',
    descriptionKey: 'marketing_automation.step.issue_promotion_code.description',
    icon: 'ticket',
    paramsSchema: issuePromotionCodeParamsSchema,
    uiFields: [],
    async execute(ctx: AutomationContext, rawParams, deps: StepDeps) {
        const params = issuePromotionCodeParamsSchema.parse(rawParams ?? {});
        if (!ctx.subjectEntityId)
            return { status: 'skipped', detail: 'no subject to issue a code to' };
        const issued = await issuePromotionCoupon(deps.em, deps.scope, {
            promotionId: params.promotionId ?? null,
            prefix: params.prefix ?? ISSUE_PROMOTION_CODE_DEFAULTS.prefix,
            randomLength: params.randomLength ?? ISSUE_PROMOTION_CODE_DEFAULTS.randomLength,
            expiresInMinutes: params.expiresInMinutes ?? ISSUE_PROMOTION_CODE_DEFAULTS.expiresInMinutes,
            maxUsesPerCustomer: params.maxUsesPerCustomer ?? ISSUE_PROMOTION_CODE_DEFAULTS.maxUsesPerCustomer,
            dedupe: params.dedupe ?? ISSUE_PROMOTION_CODE_DEFAULTS.dedupe,
            campaignId: typeof ctx.campaignId === 'string' ? ctx.campaignId : '00000000-0000-4000-8000-000000000000',
            runId: typeof ctx.runId === 'string' ? ctx.runId : null,
            contactId: ctx.subjectEntityId,
            now: deps.now,
        }, {
            commandBus: deps.container.resolve<CommandBus>('commandBus'),
            commandContext: deps.commandContext,
        });
        if ('exhausted' in issued) {
            const policy = params.exhaustedPolicy ?? ISSUE_PROMOTION_CODE_DEFAULTS.exhaustedPolicy;
            if (policy === 'stop') {
                throw new Error(issued.reason);
            }
            return { status: 'skipped', detail: issued.reason, contextPatch: { coupon: { skipped: true } } };
        }
        return {
            status: 'done',
            detail: issued.reused ? `reused coupon ${issued.code}` : `issued coupon ${issued.code}`,
            contextPatch: {
                coupon: {
                    code: issued.code,
                    expiresAt: issued.expiresAt.toISOString(),
                    promotionId: issued.promotionId,
                },
            },
        };
    },
};
