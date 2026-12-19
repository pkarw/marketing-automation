import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { customerLoyaltySummary } from "../../../../lib/loyalty.js";
import { listQuizSessionsForSubject } from "../../../../lib/quizzes.js";
import { crmFatigueBudget } from "../../../../lib/fatigue.js";
import { withPrimaryRead } from "../../../../lib/concurrency.js";
export const metadata = { GET: { requireAuth: true, requireFeatures: ['marketing_automation.loyalty.view'] } };
function readId(req: Request) {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.indexOf('customers') + 1] ?? '';
}
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId };
    const personId = readId(req);
    const { loyalty, quizzes, fatigue } = await withPrimaryRead(async () => ({
        loyalty: await customerLoyaltySummary(em, scope, personId),
        quizzes: await listQuizSessionsForSubject(em, scope, personId),
        fatigue: await crmFatigueBudget(em, scope, personId, new Date()),
    }));
    return NextResponse.json({
        loyalty,
        zeroParty: quizzes.slice(0, 8).map((row) => ({ id: row.id, answers: row.answers, completedAt: row.completedAt?.toISOString() ?? null })),
        fatigue,
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read loyalty/customers/personId",
    pathParams: z.object({ "personId": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read loyalty/customers/personId",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
