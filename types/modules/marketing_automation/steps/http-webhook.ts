import { z } from "zod";
import { assertPublicHttpUrl, SsrfError } from "../lib/ssrf-guard.js";
import { interpolate } from "../lib/interpolate.js";
import type { StepHandler } from "../lib/engine/registry.js";
import type { StepDeps } from "./deps.js";
const pair = z.object({ key: z.string(), value: z.string() });
const paramsSchema = z.object({
    method: z.enum(['GET', 'POST', 'PUT', 'PATCH']).default('POST'),
    url: z.string().min(1),
    headers: z.union([z.record(z.string(), z.string()), z.array(pair)]).default({}),
    bodyTemplate: z.string().max(20000).optional(),
    bodyFields: z.array(pair).optional(),
    authType: z.enum(['none', 'bearer', 'api_key', 'basic']).default('none'),
    authSecretName: z.string().max(80).optional(),
    authHeaderName: z.string().max(80).optional(),
    timeoutMs: z.number().int().min(1000).max(30000).default(10000),
    maxRetries: z.number().int().min(0).max(5).default(0),
});
function asRecord(value: Record<string, string> | Array<{
    key: string;
    value: string;
}>): Record<string, string> {
    if (Array.isArray(value)) {
        return Object.fromEntries(value.filter((row) => row.key).map((row) => [row.key, row.value]));
    }
    return value;
}
function applyAuth(headers: Record<string, string>, params: z.infer<typeof paramsSchema>) {
    if (params.authType === 'none' || !params.authSecretName)
        return headers;
    const secret = process.env[`OM_MARKETING_WEBHOOK_SECRET_${params.authSecretName}`] ?? process.env[params.authSecretName] ?? '';
    if (!secret)
        return headers;
    if (params.authType === 'bearer')
        headers.authorization = `Bearer ${secret}`;
    if (params.authType === 'basic')
        headers.authorization = `Basic ${Buffer.from(secret).toString('base64')}`;
    if (params.authType === 'api_key')
        headers[params.authHeaderName || 'x-api-key'] = secret;
    return headers;
}
function bodyOf(params: z.infer<typeof paramsSchema>, ctx: unknown): string {
    if (params.bodyFields && params.bodyFields.length > 0) {
        const payload = Object.fromEntries(params.bodyFields.filter((row) => row.key).map((row) => [row.key, interpolate(row.value, { trigger: ctx }, 'text')]));
        return JSON.stringify(payload);
    }
    return interpolate(params.bodyTemplate ?? '{}', { trigger: ctx }, 'text');
}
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
        const headers = applyAuth({ 'content-type': 'application/json', ...asRecord(params.headers) }, params);
        let attempt = 0;
        let last = 'no response';
        while (attempt <= params.maxRetries) {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), params.timeoutMs);
            try {
                const response = await fetch(url, {
                    method: params.method,
                    headers,
                    body: params.method === 'GET' ? undefined : bodyOf(params, ctx),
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
