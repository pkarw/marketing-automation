import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { CommandBus } from "@open-mercato/shared/lib/commands/command-bus";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { buildRequestCommandContext, commandErrorResponse, readPathUuid } from "../../../shared.js";
import { planCsvImport } from "../../../../lib/lists/import-plan.js";
import { commandJsonResponse } from "../../../command-route.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
const body = z.object({
    csv: z.string().min(1),
    consentMode: z.enum(['pending', 'subscribed']),
    consentSource: z.string().optional(),
    dryRun: z.boolean().default(true),
    mapping: z.record(z.string(), z.string()).optional(),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = readPathUuid(req, 2);
    if (!id)
        return NextResponse.json({ error: 'Invalid id' }, { status: 400 });
    const parsed = body.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid request body', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    if (parsed.data.consentMode === 'subscribed' && !parsed.data.consentSource?.trim()) {
        return NextResponse.json({ error: 'Consent source is required', code: 'marketing_automation.validation.consentSourceRequired' }, { status: 400 });
    }
    if (parsed.data.dryRun) {
        const plan = planCsvImport(parsed.data.csv, parsed.data.mapping);
        return NextResponse.json({
            totalRows: plan.rows.length,
            imported: 0,
            updated: 0,
            skipped: plan.errors,
            errors: plan.errors,
            preview: plan.rows.slice(0, 5),
            headers: plan.headers,
        });
    }
    const container = await createRequestContainer();
    const commandBus = container.resolve<CommandBus>('commandBus');
    try {
        const { result, logEntry } = await commandBus.execute('marketing_automation.lists.import_csv', {
            input: { listId: id, ...parsed.data },
            ctx: buildRequestCommandContext(container, auth, req),
        });
        return commandJsonResponse(result, 200, logEntry);
    }
    catch (error) {
        return commandErrorResponse(error);
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run lists/id/import",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Create or run lists/id/import",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: body },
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
