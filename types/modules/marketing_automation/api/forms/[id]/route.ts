import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingForm } from "../../../data/entities.js";
import { buildRequestCommandContext, commandErrorResponse, readPathUuid } from "../../shared.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse } from "../../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PATCH: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
    DELETE: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.publish'] },
};
async function scoped(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return { error: organizationScopeRequiredResponse() };
    const id = readPathUuid(req);
    if (!id)
        return { error: NextResponse.json({ error: 'Invalid id' }, { status: 400 }) };
    return { auth, organizationId, id };
}
function serialize(row: MarketingForm) {
    return {
        id: row.id,
        title: row.title,
        slug: row.slug,
        description: row.description ?? null,
        fields: row.fields,
        consentText: row.consentText ?? null,
        doubleOptInEnabled: row.doubleOptInEnabled,
        confirmationEmailSubject: row.confirmationEmailSubject ?? null,
        confirmationEmailDocument: row.confirmationEmailDocument ?? null,
        thankYouMessage: row.thankYouMessage ?? null,
        redirectUrl: row.redirectUrl ?? null,
        staticListId: row.staticListId ?? null,
        status: row.status,
        updatedAt: row.updatedAt.toISOString(),
    };
}
export async function GET(req: Request) {
    const ctx = await scoped(req);
    if ('error' in ctx && ctx.error)
        return ctx.error;
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const row = await findOneWithDecryption(em, MarketingForm, { id: ctx.id, tenantId: ctx.auth.tenantId!, organizationId: ctx.organizationId }, undefined, { tenantId: ctx.auth.tenantId!, organizationId: ctx.organizationId });
    if (!row)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(serialize(row));
}
const patchSchema = z.object({
    title: z.string().trim().min(1).max(160).optional(),
    slug: z.string().trim().min(1).max(80).optional(),
    description: z.string().max(2000).nullable().optional(),
    fields: z.array(z.record(z.string(), z.unknown())).optional(),
    consentText: z.string().max(2000).nullable().optional(),
    doubleOptInEnabled: z.boolean().optional(),
    confirmationEmailSubject: z.string().max(200).nullable().optional(),
    confirmationEmailDocument: z.record(z.string(), z.unknown()).nullable().optional(),
    thankYouMessage: z.string().max(2000).nullable().optional(),
    redirectUrl: z.string().max(500).nullable().optional(),
    staticListId: z.string().uuid().nullable().optional(),
});
export async function PATCH(req: Request) {
    const ctx = await scoped(req);
    if ('error' in ctx && ctx.error)
        return ctx.error;
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { logEntry } = await commandBus.execute('marketing_automation.forms.update', {
            input: { id: ctx.id, ...parsed.data },
            ctx: buildRequestCommandContext(container, ctx.auth, req),
        });
        return commandJsonResponse({ ok: true }, 200, logEntry);
    }
    catch (error) {
        return commandErrorResponse(error);
    }
}
export async function DELETE(req: Request) {
    const ctx = await scoped(req);
    if ('error' in ctx && ctx.error)
        return ctx.error;
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { logEntry } = await commandBus.execute('marketing_automation.forms.archive', {
            input: { id: ctx.id },
            ctx: buildRequestCommandContext(container, ctx.auth, req),
        });
        return commandJsonResponse({ ok: true }, 200, logEntry);
    }
    catch (error) {
        return commandErrorResponse(error);
    }
}
export async function POST(req: Request) {
    const ctx = await scoped(req);
    if ('error' in ctx && ctx.error)
        return ctx.error;
    const body = await req.json().catch(() => null) as {
        action?: string;
    } | null;
    const action = body?.action;
    if (action !== 'publish' && action !== 'unpublish') {
        return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { result, logEntry } = await commandBus.execute<{
            id: string;
        }, {
            id: string;
            status: string;
        }>(action === 'publish' ? 'marketing_automation.forms.publish' : 'marketing_automation.forms.unpublish', { input: { id: ctx.id }, ctx: buildRequestCommandContext(container, ctx.auth, req) });
        return commandJsonResponse(result, 200, logEntry);
    }
    catch (error) {
        return commandErrorResponse(error);
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read forms/id",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read forms/id",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PATCH: {
            summary: "Update forms/id",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: patchSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        DELETE: {
            summary: "Delete forms/id",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        POST: {
            summary: "Create or run forms/id",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: patchSchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
