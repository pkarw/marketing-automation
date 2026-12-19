import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import type { RbacService } from "@open-mercato/core/modules/auth/services/rbacService";
import { CrudHttpError } from "@open-mercato/shared/lib/crud/errors";
import { buildRequestCommandContext } from "../../shared.js";
import { commandJsonResponse } from "../../command-route.js";
/**
 * Enable, disable or delete several campaigns at once.
 *
 * Enabling and disabling go through the same command as the single-campaign switch, so a campaign
 * with no steps or no triggers is still refused. Deleting goes through the delete command, which
 * removes the trigger rows the dispatcher probes. The route itself is `campaigns.manage`; turning
 * campaigns on or off additionally requires `campaigns.publish`, checked inside because one method
 * cannot declare two different grants.
 */
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
const bodySchema = z.object({
    action: z.enum(['enable', 'disable', 'delete']),
    ids: z.array(z.string().uuid()).min(1).max(50),
});
type BulkResult = {
    id: string;
    ok: boolean;
    error?: string;
    code?: string;
};
function failureOf(error: unknown): {
    error: string;
    code?: string;
} {
    if (error instanceof CrudHttpError) {
        const body = error.body as {
            error?: string;
            code?: string;
        } | undefined;
        return { error: body?.error ?? 'Request failed', code: body?.code };
    }
    if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') {
        const code = 'code' in error && typeof error.code === 'string' ? error.code : undefined;
        return { error: error.message, code };
    }
    return { error: 'Request failed' };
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
        return NextResponse.json({ error: 'Invalid request body', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    if (parsed.data.action !== 'delete') {
        const rbac = container.resolve<RbacService>('rbacService');
        const mayPublish = await rbac.userHasAllFeatures(auth.sub, ['marketing_automation.campaigns.publish'], { tenantId: auth.tenantId, organizationId });
        if (!mayPublish) {
            return NextResponse.json({ error: 'Publishing needs the campaigns.publish permission', code: 'marketing_automation.errors.publishForbidden' }, { status: 403 });
        }
    }
    const commandBus = container.resolve<CommandBus>('commandBus');
    const ctx = buildRequestCommandContext(container, auth, req);
    const ids = [...new Set(parsed.data.ids)];
    const results: BulkResult[] = [];
    for (const id of ids) {
        try {
            if (parsed.data.action === 'delete') {
                await commandBus.execute('marketing_automation.campaigns.delete', { input: { id }, ctx });
            }
            else {
                await commandBus.execute('marketing_automation.campaigns.set_enabled', {
                    input: { id, isEnabled: parsed.data.action === 'enable' },
                    ctx,
                });
            }
            results.push({ id, ok: true });
        }
        catch (error) {
            const failed = failureOf(error);
            results.push({ id, ok: false, error: failed.error, code: failed.code });
        }
    }
    return NextResponse.json({
        action: parsed.data.action,
        results,
        ok: results.filter((result) => result.ok).length,
        failed: results.filter((result) => !result.ok).length,
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run campaigns/bulk",
    methods: {
        POST: {
            summary: "Create or run campaigns/bulk",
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
