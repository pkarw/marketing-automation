import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingQuizConfig } from "../../../../data/entities.js";
import { previewRecommendations } from "../../../../lib/quizzes.js";
import { ORGANIZATIONS } from "../../../../lib/external/tables.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../lib/rate-limit.js";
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
    const quiz = await em.findOne(MarketingQuizConfig, { id: readId(req) });
    if (!quiz)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const recommendations = await previewRecommendations(em, { tenantId: quiz.tenantId, organizationId: quiz.organizationId }, quiz, parsed.data.answers);
    return NextResponse.json({ recommendations, anonymous: true, crmWritten: false });
}
