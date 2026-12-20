import { z } from "zod";
const PII_KEY = /(tenant_id|organization_id|saleschannelid|sales_channel_id|email|phone|api[_-]?key|secret|token|password|stat)/i;
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE = /\+?\d[\d\s().-]{7,}\d/;
export const blueprintSchema = z.object({
    kind: z.literal('marketing_automation.blueprint'),
    version: z.string().min(1).max(20),
    name: z.string().min(1).max(120),
    industry: z.enum(['ecommerce', 'b2b', 'saas', 'retail']),
    description: z.string().max(500).default(''),
    journeys: z.array(z.object({
        key: z.string().min(1),
        name: z.string().min(1),
        steps: z.array(z.object({
            id: z.string().min(1),
            kind: z.string().min(1),
            summary: z.string().min(1),
        })).max(40),
    })).max(20),
    segments: z.array(z.object({
        key: z.string().min(1),
        name: z.string().min(1),
        rule: z.string().min(1),
    })).max(30),
    templates: z.array(z.object({
        key: z.string().min(1),
        name: z.string().min(1),
        channel: z.string().min(1),
        subject: z.string().max(200).default(''),
        body: z.string().max(4000),
    })).max(40),
}).strict();
function stripValue(value) {
    if (typeof value === 'string') {
        if (EMAIL.test(value) || PHONE.test(value))
            return '[redacted]';
        return value;
    }
    if (Array.isArray(value))
        return value.map(stripValue);
    if (value && typeof value === 'object')
        return stripBlueprintPii(value);
    return value;
}
export function stripBlueprintPii(input) {
    const out = {};
    for (const [key, value] of Object.entries(input)) {
        if (PII_KEY.test(key))
            continue;
        out[key] = stripValue(value);
    }
    return out;
}
export function collectPiiLeaks(value, path = '') {
    if (typeof value === 'string') {
        const leaks = [];
        if (EMAIL.test(value))
            leaks.push(`${path || 'value'}:email`);
        if (PHONE.test(value) && !/^\d{4}-\d{2}-\d{2}/.test(value))
            leaks.push(`${path || 'value'}:phone`);
        return leaks;
    }
    if (Array.isArray(value))
        return value.flatMap((item, index) => collectPiiLeaks(item, `${path}[${index}]`));
    if (value && typeof value === 'object') {
        return Object.entries(value).flatMap(([key, child]) => {
            if (PII_KEY.test(key))
                return [`${path ? `${path}.` : ''}${key}`];
            return collectPiiLeaks(child, path ? `${path}.${key}` : key);
        });
    }
    return [];
}
export function validateBlueprint(raw) {
    const parsed = blueprintSchema.safeParse(raw);
    if (!parsed.success) {
        return { ok: false, errors: parsed.error.issues.map((issue) => `${issue.path.join('.') || 'root'}: ${issue.message}`) };
    }
    const leaks = collectPiiLeaks(parsed.data);
    if (leaks.length > 0)
        return { ok: false, errors: leaks.map((leak) => `PII leak: ${leak}`) };
    return { ok: true, document: parsed.data, leaks: [] };
}
export function exportBlueprint(input) {
    const stripped = stripBlueprintPii({
        kind: 'marketing_automation.blueprint',
        version: '1.0.0',
        name: input.name,
        industry: input.industry,
        description: input.description ?? '',
        journeys: input.journeys,
        segments: input.segments,
        templates: input.templates,
    });
    const validated = validateBlueprint(stripped);
    if (!validated.ok) {
        throw new Error(validated.errors.join('; '));
    }
    return validated.document;
}
