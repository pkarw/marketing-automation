import { z } from "zod";
import { assertPublicHttpUrl, SsrfError } from "../lib/ssrf-guard.js";
import { interpolate } from "../lib/interpolate.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { StepDeps } from "./deps.js";
const paramsSchema = z.object({
    method: z.enum(['GET', 'POST', 'PUT', 'PATCH']).default('POST'),
    url: z.string().min(1),
    headers: z.record(z.string(), z.string()).default({}),
    bodyTemplate: z.string().max(20000).optional(),
    timeoutMs: z.number().int().min(1000).max(30000).default(10000),
    maxRetries: z.number().int().min(0).max(5).default(0),
});
export const httpWebhookStep: StepHandler<StepDeps> = {
    type: 'http_webhook',
    labelKey: 'marketing_automation.step.http_webhook.label',
    descriptionKey: 'marketing_automation.step.http_webhook.description',
    icon: 'webhook',
    paramsSchema,
    uiFields: [
        { name: 'method', kind: 'select', labelKey: 'marketing_automation.step.http_webhook.param.method', options: [
                { value: 'GET', labelKey: 'marketing_automation.step.http_webhook.method.get' },
                { value: 'POST', labelKey: 'marketing_automation.step.http_webhook.method.post' },
                { value: 'PUT', labelKey: 'marketing_automation.step.http_webhook.method.put' },
                { value: 'PATCH', labelKey: 'marketing_automation.step.http_webhook.method.patch' },
            ] },
        { name: 'url', kind: 'text', labelKey: 'marketing_automation.step.http_webhook.param.url', required: true },
        { name: 'bodyTemplate', kind: 'textarea', labelKey: 'marketing_automation.step.http_webhook.param.body' },
        { name: 'timeoutMs', kind: 'number', labelKey: 'marketing_automation.step.http_webhook.param.timeout' },
    ],
    async execute(ctx, rawParams) {
        const params = paramsSchema.parse(rawParams);
        const url = interpolate(params.url, { trigger: ctx }, 'text');
        try {
            await assertPublicHttpUrl(url);
        }
        catch (error) {
            if (error instanceof SsrfError)
                return { status: 'skipped', detail: 'webhook url blocked' };
            throw error;
        }
        let attempt = 0;
        let last = 'no response';
        while (attempt <= params.maxRetries) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), params.timeoutMs);
            try {
                const response = await fetch(url, {
                    method: params.method,
                    headers: params.headers,
                    body: params.method === 'GET' ? undefined : interpolate(params.bodyTemplate ?? '{}', { trigger: ctx }, 'text'),
                    redirect: 'manual',
                    signal: controller.signal,
                });
                clearTimeout(timer);
                if (response.status >= 300 && response.status < 400)
                    return { status: 'skipped', detail: 'webhook redirect blocked' };
                if (response.ok)
                    return { status: 'done', detail: `webhook ${response.status}` };
                last = `webhook ${response.status}`;
            }
            catch {
                clearTimeout(timer);
                last = 'webhook failed';
            }
            attempt += 1;
        }
        return { status: 'skipped', detail: last };
    },
};
