import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema } from "../../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../../lib/rate-limit.js";
import { embedScript } from "../../../../../lib/quizzes.js";
export const metadata = { GET: { requireAuth: false } };
export async function GET(req: Request) {
    const limited = await enforceMarketingRateLimit({
        req,
        container: await createRequestContainer(),
        config: optOutRateLimitConfig,
        namespace: 'quiz-embed',
        credential: new URL(req.url).pathname,
        errorMessage: 'Too many requests',
        posture: 'fail-open',
    });
    if (limited)
        return limited;
    const parts = new URL(req.url).pathname.split('/').filter(Boolean);
    const slug = parts[parts.indexOf('quizzes') + 1] ?? '';
    return new NextResponse(embedScript(decodeURIComponent(slug)), {
        headers: { 'content-type': 'application/javascript; charset=utf-8', 'cache-control': 'public, max-age=60' },
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read public/quizzes/slug/embed.js",
    pathParams: z.object({ "slug": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read public/quizzes/slug/embed.js",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: z.string(), mediaType: 'application/javascript' }],
            errors: [
                { status: 404, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
