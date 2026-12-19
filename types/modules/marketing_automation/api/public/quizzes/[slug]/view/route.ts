import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema } from "../../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../../lib/rate-limit.js";
import { loadPublicQuiz, quizQuestions, renderPublicQuizHtml } from "../../../../../lib/quizzes.js";
export const metadata = { GET: { requireAuth: false } };
function readSlug(req: Request) {
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    return decodeURIComponent(parts[parts.indexOf('quizzes') + 1] ?? '');
}
export async function GET(req: Request) {
    const limited = await enforceMarketingRateLimit({
        req,
        container: await createRequestContainer(),
        config: optOutRateLimitConfig,
        namespace: 'quiz-view',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many requests',
        posture: 'fail-open',
    });
    if (limited)
        return limited;
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const orgSlug = new URL(req.url).searchParams.get('org');
    const loaded = await loadPublicQuiz(em, readSlug(req), orgSlug);
    const html = renderPublicQuizHtml({
        title: loaded?.quiz.title ?? 'Quiz',
        slug: readSlug(req),
        orgSlug: loaded?.orgSlug ?? orgSlug,
        captureMode: loaded?.quiz.captureMode ?? 'optional',
        questions: loaded ? quizQuestions(loaded.quiz) : [],
        unavailable: !loaded,
    });
    return new NextResponse(html, {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read public/quizzes/slug/view",
    pathParams: z.object({ "slug": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read public/quizzes/slug/view",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: z.string(), mediaType: 'text/html' }],
            errors: [
                { status: 404, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
