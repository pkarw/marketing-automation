import { z } from "zod";
import type { StepHandler } from "../lib/engine/registry.js";
import type { StepDeps } from "./deps.js";
import { resolveWhatsappSend } from "../lib/engine/whatsapp-window.js";
const paramsSchema = z.object({
    mode: z.enum(['hsm', 'session']).default('hsm'),
    templateName: z.string().max(120).optional(),
    fallback: z.enum(['hsm', 'email', 'sms', 'skip']).optional(),
    body: z.string().max(1000).optional(),
});
export const sendWhatsappStep: StepHandler<StepDeps> = {
    type: 'send_whatsapp',
    labelKey: 'marketing_automation.step.send_whatsapp.label',
    descriptionKey: 'marketing_automation.step.send_whatsapp.description',
    icon: 'message',
    channel: 'whatsapp',
    paramsSchema,
    uiFields: [
        { name: 'templateName', kind: 'text', labelKey: 'marketing_automation.step.send_whatsapp.param.template', required: false },
        { name: 'body', kind: 'textarea', labelKey: 'marketing_automation.step.send_whatsapp.param.body', required: false },
    ],
    async execute(_ctx, rawParams) {
        const params = paramsSchema.parse(rawParams);
        if (params.mode === 'session' && !params.fallback) {
            return { status: 'skipped', detail: 'fallback_required' };
        }
        const decision = resolveWhatsappSend({
            mode: params.mode,
            windowOpen: false,
            fallback: params.fallback ?? 'hsm',
            hsmApproved: Boolean(params.templateName),
        });
        if (decision.action === 'skip')
            return { status: 'skipped', detail: decision.reason };
        return { status: 'done', detail: `whatsapp ${decision.action}` };
    },
};
