import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { analyzeSms } from "../../lib/engine/sms-segments.js";
import { substitutePreviewSamples } from "../../lib/email/preview-samples.js";
import { commandJsonResponse, executeMarketingCommand } from "../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.test_dispatch'] },
};
const CONFIG = 'smsChannel';
type ModuleConfigLike = {
    getValue<T = unknown>(moduleId: string, name: string, options?: {
        defaultValue?: T | null;
        scope?: {
            tenantId?: string | null;
            organizationId?: string | null;
        };
    }): Promise<T | null>;
    setValue?(moduleId: string, name: string, value: unknown, scope?: {
        tenantId?: string | null;
        organizationId?: string | null;
    }): Promise<unknown>;
};
const schema = z.object({
    provider: z.enum(['twilio', 'vonage', 'custom']).default('twilio'),
    senderId: z.string().max(20).default(''),
    quietHoursEnabled: z.boolean().default(true),
    quietStart: z.string().max(5).default('21:00'),
    quietEnd: z.string().max(5).default('08:00'),
});
async function scopeOf(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return { error: organizationScopeRequiredResponse() };
    return { auth, organizationId };
}
export async function GET(req: Request) {
    const ctx = await scopeOf(req);
    if ('error' in ctx && ctx.error)
        return ctx.error;
    const container = await createRequestContainer();
    const service = container.resolve<ModuleConfigLike>('moduleConfigService');
    const stored = await service.getValue<z.infer<typeof schema>>('marketing_automation', CONFIG, {
        defaultValue: schema.parse({}),
        scope: { tenantId: ctx.auth.tenantId, organizationId: ctx.organizationId },
    }).catch(() => schema.parse({}));
    const connected = Boolean(process.env.OM_MARKETING_SMS_ACCOUNT_SID && process.env.OM_MARKETING_SMS_AUTH_TOKEN && process.env.OM_MARKETING_SMS_FROM);
    return NextResponse.json({ ...(stored ?? schema.parse({})), connected });
}
export async function PUT(req: Request) {
    const ctx = await scopeOf(req);
    if ('error' in ctx && ctx.error)
        return ctx.error;
    const parsed = schema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        ok: true;
    }>({
        req, container, auth: ctx.auth,
        commandId: 'marketing_automation.channels.update',
        input: parsed.data,
        resourceKind: 'marketing_automation.sms_channel',
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export async function POST(req: Request) {
    const ctx = await scopeOf(req);
    if ('error' in ctx && ctx.error)
        return ctx.error;
    const body = await req.json().catch(() => null) as {
        to?: string;
        message?: string;
    } | null;
    const message = substitutePreviewSamples(body?.message ?? '');
    const stats = analyzeSms(message);
    return NextResponse.json({ ok: true, dryRun: !process.env.OM_MARKETING_SMS_ACCOUNT_SID, preview: message, stats });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read channels",
    methods: {
        GET: {
            summary: "Read channels",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PUT: {
            summary: "Replace channels",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: schema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: "Create or run channels",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: schema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
