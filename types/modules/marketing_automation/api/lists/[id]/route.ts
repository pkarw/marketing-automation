import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonBodySchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { findOneWithDecryption, findWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingStaticList, MarketingStaticListMember } from "../../../data/entities.js";
import { buildRequestCommandContext, commandErrorResponse, readPathUuid } from "../../shared.js";
import { commandJsonResponse } from "../../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PUT: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
    DELETE: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req);
    if (!id)
        return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const list = await findOneWithDecryption(em, MarketingStaticList, { id, ...scope, deletedAt: null }, undefined, scope);
    if (!list)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const members = await findWithDecryption(em, MarketingStaticListMember, { ...scope, listId: id }, { limit: 100, orderBy: { addedAt: 'DESC' } }, scope);
    return NextResponse.json({
        id: list.id,
        name: list.name,
        description: list.description ?? null,
        memberCount: list.memberCount,
        members: members.map((member) => ({
            id: member.id,
            email: member.email,
            contactId: member.contactId ?? null,
            consentStatus: member.consentStatus,
            addedAt: member.addedAt.toISOString(),
        })),
    });
}
export async function PUT(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req);
    if (!id)
        return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    const parsed = z.object({ name: z.string().min(1).optional(), description: z.string().nullable().optional() }).safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { logEntry } = await commandBus.execute('marketing_automation.lists.update', {
            input: { id, ...parsed.data },
            ctx: buildRequestCommandContext(container, auth, req),
        });
        return commandJsonResponse({ id }, 200, logEntry);
    }
    catch (error) {
        return commandErrorResponse(error);
    }
}
export async function DELETE(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req);
    if (!id)
        return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { logEntry } = await commandBus.execute('marketing_automation.lists.delete', {
            input: { id },
            ctx: buildRequestCommandContext(container, auth, req),
        });
        return commandJsonResponse({ id }, 200, logEntry);
    }
    catch (error) {
        return commandErrorResponse(error);
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read lists/id",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read lists/id",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        PUT: {
            summary: "Replace lists/id",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: marketingJsonBodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
        DELETE: {
            summary: "Delete lists/id",
            tags: ['Marketing Automation'],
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
