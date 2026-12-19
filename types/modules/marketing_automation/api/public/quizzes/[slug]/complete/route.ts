import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { completeQuizSession, loadPublicQuiz } from "../../../../../lib/quizzes.js";
import { findSubjectByEmailWithIndex } from "../../../../../lib/email-index.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../../lib/rate-limit.js";
import { readBoundedJson } from "../../../../../lib/bounded-json.js";
export const metadata = { POST: { requireAuth: false } };
const bodySchema = z.object({
    answers: z.record(z.string(), z.unknown()).default({}),
    email: z.string().email().optional(),
    consent: z.boolean().optional(),
    orgSlug: z.string().min(1).optional(),
});
function readSlug(req: Request) {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return parts[parts.indexOf('quizzes') + 1] ?? '';
}
export async function POST(req: Request) {
    const container = await createRequestContainer();
    const limited = await enforceMarketingRateLimit({
        req,
        container,
        config: optOutRateLimitConfig,
        namespace: 'quiz-complete',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many submissions',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const bounded = await readBoundedJson(req);
    if (!bounded.ok)
        return bounded.response;
    const parsed = bodySchema.safeParse(bounded.value);
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    const em = container.resolve<EntityManager>('em');
    const loaded = await loadPublicQuiz(em, readSlug(req), parsed.data.orgSlug ?? new URL(req.url).searchParams.get('org'));
    if (!loaded)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const { quiz, scope } = loaded;
    let subjectEntityId: string | null = null;
    if (parsed.data.email && parsed.data.consent) {
        subjectEntityId = await findSubjectByEmailWithIndex(em, scope, parsed.data.email).catch(() => null);
    }
    const result = await completeQuizSession(em, scope, {
        quizId: quiz.id,
        answers: parsed.data.answers,
        email: parsed.data.email ?? null,
        consent: parsed.data.consent === true,
        subjectEntityId,
    });
    return NextResponse.json({
        recommendations: result?.recommendations ?? { skus: [], fallback: true },
        crmWritten: result?.crmWritten === true,
        anonymous: !(parsed.data.email && parsed.data.consent),
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run public/quizzes/slug/complete",
    pathParams: z.object({ "slug": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Create or run public/quizzes/slug/complete",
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
