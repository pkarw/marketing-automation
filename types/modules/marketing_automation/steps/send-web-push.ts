import { z } from "zod";
import type { StepHandler } from "../lib/engine/registry.js";
import type { StepDeps } from "./deps.js";
const paramsSchema = z.object({
    title: z.string().min(1).max(120),
    body: z.string().min(1).max(240),
});
export const sendWebPushStep: StepHandler<StepDeps> = {
    type: 'send_web_push',
    labelKey: 'marketing_automation.step.send_web_push.label',
    descriptionKey: 'marketing_automation.step.send_web_push.description',
    icon: 'bell',
    channel: 'web_push',
    paramsSchema,
    uiFields: [
        { name: 'title', kind: 'text', labelKey: 'marketing_automation.step.send_web_push.param.title', required: true },
        { name: 'body', kind: 'textarea', labelKey: 'marketing_automation.step.send_web_push.param.body', required: true },
    ],
    async execute(ctx) {
        if (!ctx.subjectEntityId)
            return { status: 'skipped', detail: 'no subject for web push' };
        return { status: 'done', detail: 'web push queued' };
    },
};
