import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { z } from "zod";
import { MarketingQuizConfig } from "../../../data/entities.js";
import { embedSnippet, quizQuestions } from "../../../lib/quizzes.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { commandJsonResponse, executeMarketingCommand } from "../../command-route.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    PATCH: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
function readId(req: Request) {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.indexOf('quizzes') + 1] ?? '';
}
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const row = await findOneWithDecryption(em, MarketingQuizConfig, { id: readId(req), tenantId: auth.tenantId, organizationId }, undefined, { tenantId: auth.tenantId, organizationId: organizationId });
    if (!row)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({
        id: row.id, title: row.title, slug: row.slug, status: row.status, presentation: row.presentation,
        captureMode: row.captureMode, crmEntity: row.crmEntity, overwritePolicy: row.overwritePolicy,
        fieldMappings: row.fieldMappings, recommendationRules: row.recommendationRules,
        displayConfig: row.displayConfig, couponConfig: row.couponConfig, formId: row.formId ?? null,
        questions: quizQuestions(row), templateKey: row.templateKey,
        embedSnippet: embedSnippet(row.slug),
        previewUrl: `/api/marketing_automation/public/quizzes/${encodeURIComponent(row.slug)}/view`,
    });
}
const patchSchema = z.object({
    title: z.string().trim().min(1).max(160).optional(),
    slug: z.string().trim().min(1).max(80).optional(),
    presentation: z.enum(['inline', 'lp', 'popup', 'slide_in']).optional(),
    captureMode: z.enum(['required', 'optional']).optional(),
    crmEntity: z.enum(['customers:person', 'customers:company']).optional(),
    overwritePolicy: z.enum(['fill_empty', 'always']).optional(),
    fieldMappings: z.array(z.record(z.string(), z.unknown())).optional(),
    recommendationRules: z.array(z.record(z.string(), z.unknown())).optional(),
    displayConfig: z.record(z.string(), z.unknown()).optional(),
    couponConfig: z.record(z.string(), z.unknown()).optional(),
    status: z.enum(['draft', 'in_review', 'published', 'archived']).optional(),
    formId: z.string().uuid().nullable().optional(),
});
export async function PATCH(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = patchSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    const container = await createRequestContainer();
    const executed = await executeMarketingCommand<{
        id: string;
        status: string;
    }>({
        req, container, auth,
        commandId: 'marketing_automation.quizzes.update',
        input: { id: readId(req), ...parsed.data },
        resourceKind: 'marketing_automation.quiz',
        resourceId: readId(req),
        operation: 'update',
    });
    if ('response' in executed)
        return executed.response;
    return commandJsonResponse(executed.result, 200, executed.logEntry);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read quizzes/id",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read quizzes/id",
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
            summary: "Update quizzes/id",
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
