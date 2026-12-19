import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../lib/rate-limit.js";
import { loadPublicQuiz, serializePublicQuiz } from "../../../../lib/quizzes.js";
export const metadata = { GET: { requireAuth: false } };
function readSlug(req) {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return decodeURIComponent(parts[parts.indexOf('quizzes') + 1] ?? '');
}
export async function GET(req) {
    const limited = await enforceMarketingRateLimit({
        req,
        container: await createRequestContainer(),
        config: optOutRateLimitConfig,
        namespace: 'quiz-public',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many requests',
        posture: 'fail-open',
    });
    if (limited)
        return limited;
    const em = (await createRequestContainer()).resolve('em');
    const orgSlug = new URL(req.url).searchParams.get('org');
    const loaded = await loadPublicQuiz(em, readSlug(req), orgSlug);
    if (!loaded)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json(serializePublicQuiz(loaded.quiz, loaded.orgSlug));
}
export const openApi = {
    tag: 'Marketing Automation',
    summary: "Read public/quizzes/slug",
    pathParams: z.object({ "slug": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read public/quizzes/slug",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 404, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
