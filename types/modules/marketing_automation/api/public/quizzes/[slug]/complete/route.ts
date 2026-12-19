import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingQuizConfig } from "../../../../../data/entities.js";
import { completeQuizSession } from "../../../../../lib/quizzes.js";
import { ORGANIZATIONS } from "../../../../../lib/external/tables.js";
import { findSubjectByEmailWithIndex } from "../../../../../lib/email-index.js";
import { enforceMarketingRateLimit, optOutRateLimitConfig } from "../../../../../lib/rate-limit.js";
export const metadata = { POST: { requireAuth: false } };
const bodySchema = z.object({
    answers: z.record(z.string(), z.unknown()).default({}),
    email: z.string().email().optional(),
    consent: z.boolean().optional(),
    orgSlug: z.string().min(1),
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
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    const em = container.resolve<EntityManager>('em');
    const orgs = await em.execute<Array<{
        id: string;
        tenant_id: string;
    }>>(`select id, tenant_id from ${ORGANIZATIONS} where slug = ? and is_active = true limit 1`, [parsed.data.orgSlug]);
    const org = orgs[0];
    if (!org)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const scope = { tenantId: org.tenant_id, organizationId: org.id };
    const quiz = await em.findOne(MarketingQuizConfig, { ...scope, slug: readSlug(req), status: 'published' })
        ?? await em.findOne(MarketingQuizConfig, { ...scope, slug: readSlug(req) });
    if (!quiz)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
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
