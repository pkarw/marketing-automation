import { z } from "zod";
import { conditionExpressionSchema } from "@open-mercato/core/modules/business_rules/data/validators";
import { IF_ELSE_STEP_TYPE } from "../lib/engine/depth.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { StepDeps } from "./deps.js";
const stepShape = z.object({
    id: z.string().min(1),
    type: z.string().min(1),
    params: z.record(z.string(), z.unknown()).default({}),
});
/**
 * A runtime branch.
 *
 * Unlike a split, the lane is not chosen from the subject id. The executor evaluates `condition`
 * when it reaches the step and then walks `yesSteps` or `noSteps`. This handler exists so the
 * palette can offer it and the save can validate the tree; the executor never calls `execute`.
 */
export const ifElseStep: StepHandler<StepDeps> = {
    type: IF_ELSE_STEP_TYPE,
    labelKey: 'marketing_automation.step.if_else.label',
    descriptionKey: 'marketing_automation.step.if_else.description',
    icon: 'git-branch',
    paramsSchema: z.object({
        condition: conditionExpressionSchema,
        yesSteps: z.array(stepShape).default([]),
        noSteps: z.array(stepShape).default([]),
    }),
    uiFields: [],
    async execute() {
        return { status: 'skipped', detail: 'if_else is resolved by the executor' };
    },
};
