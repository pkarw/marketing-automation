import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { warmupDashboard } from "../../../lib/warmup.js";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
import { COMMUNICATION_CHANNELS } from "../../../lib/external/tables.js";
import { withPrimaryRead } from "../../../lib/concurrency.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.settings.manage'] },
};
const bodySchema = z.object({
    communicationChannelId: z.string().uuid(),
    startPerDay: z.number().int().positive().optional(),
    targetPerDay: z.number().int().positive().optional(),
    profile: z.enum(['conservative', 'standard', 'custom']).optional(),
    customRate: z.number().positive().optional(),
    bounceBrake: z.number().positive().optional(),
    spamBrake: z.number().positive().optional(),
    prioritizeEngaged: z.boolean().optional(),
});
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    let channels: Array<{
        id: string;
        label: string;
    }> = [];
    try {
        const rows = await em.execute<Array<{
            id: string;
            display_name: string | null;
            provider_key: string;
            external_identifier: string | null;
        }>>(`select id, display_name, provider_key, external_identifier from ${COMMUNICATION_CHANNELS}
        where tenant_id = ? and organization_id = ? limit 50`, [scope.tenantId, scope.organizationId]);
        channels = rows.map((row) => ({ id: row.id, label: channelDisplayLabel(row) }));
    }
    catch {
        channels = [];
    }
    const dashboard = await withPrimaryRead(() => warmupDashboard(em, scope, new Date()));
    const labels = new Map(channels.map((channel) => [channel.id, channel.label]));
    return NextResponse.json({
        ...dashboard,
        plans: dashboard.plans.map((plan) => ({
            ...plan,
            channelLabel: labels.get(plan.communicationChannelId) ?? (looksLikeUuid(plan.channelLabel) ? (labels.get(plan.channelLabel) ?? plan.channelLabel) : plan.channelLabel),
        })),
        channels,
    });
}
function looksLikeUuid(value: string): boolean {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    let channelLabel = parsed.data.communicationChannelId;
    try {
        const rows = await em.execute<Array<{
            id: string;
            display_name: string | null;
            provider_key: string;
            external_identifier: string | null;
        }>>(`select id, display_name, provider_key, external_identifier from ${COMMUNICATION_CHANNELS}
        where id = ? and tenant_id = ? limit 1`, [parsed.data.communicationChannelId, scope.tenantId]);
        if (rows[0])
            channelLabel = channelDisplayLabel(rows[0]);
    }
    catch {
        channelLabel = parsed.data.communicationChannelId;
    }
    const executed = await executeMarketingCommand<{
        id: string;
        status: string;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.deliverability.create_warmup',
        input: { ...parsed.data, channelLabel },
        resourceKind: 'marketing_automation.warmup_plan',
        operation: 'create',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
function channelDisplayLabel(row: {
    display_name: string | null;
    provider_key: string;
    external_identifier: string | null;
}): string {
    const name = row.display_name?.trim();
    if (name)
        return name;
    return `${row.provider_key}${row.external_identifier ? ` · ${row.external_identifier}` : ''}`;
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read deliverability/warmup",
    methods: {
        GET: {
            summary: "Read deliverability/warmup",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: "Create or run deliverability/warmup",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
