import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingQuizConfig } from "../../../../data/entities.js";
import { previewRecommendations } from "../../../../lib/quizzes.js";
import { ORGANIZATIONS } from "../../../../lib/external/tables.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../lib/rate-limit.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
export const metadata = {
    POST: { requireAuth: false },
};
const bodySchema = z.object({
    answers: z.record(z.string(), z.unknown()).default({}),
    orgSlug: z.string().optional(),
});
function readId(req: Request) {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.indexOf('quizzes') + 1] ?? '';
}
export async function POST(req: Request) {
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: optOutRateLimitConfig,
        namespace: 'quiz-preview',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many requests',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const parsed = bodySchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    const em = container.resolve<EntityManager>('em');
    // Public preview looks the quiz up by id before tenant/org are known.
    const quiz = await findOneWithDecryption(em, MarketingQuizConfig, { id: readId(req) }, undefined, { tenantId: null, organizationId: null });
    if (!quiz)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const recommendations = await previewRecommendations(em, { tenantId: quiz.tenantId, organizationId: quiz.organizationId }, quiz, parsed.data.answers);
    return NextResponse.json({ recommendations, anonymous: true, crmWritten: false });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run quizzes/id/preview-recommendations",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Create or run quizzes/id/preview-recommendations",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
