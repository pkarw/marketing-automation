import type { EntityManager } from "@mikro-orm/postgresql";
import { NextResponse } from "next/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingSurveyPrompt } from "../../../../data/entities.js";
import { escapeHtml } from "../../../../lib/email-renderer.js";
import { isValidNpsScore } from "../../../../lib/engine/analytics-math.js";
import { resolveTrackingSecret, verifyTrackingToken, type NpsTokenClaims } from "../../../../lib/engine/tokens.js";
export const metadata = {
    GET: { requireAuth: false },
    POST: { requireAuth: false },
};
function renderHtml(title: string, innerHtml: string, status: number): NextResponse {
    const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${escapeHtml(title)}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;max-width:480px;width:100%;padding:32px;box-shadow:0 1px 3px rgba(0,0,0,.06)}h1{margin:0 0 12px;font-size:20px}p{margin:0 0 16px;line-height:1.5;color:#475569}textarea{width:100%;min-height:90px;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font:inherit;box-sizing:border-box}button{margin-top:12px;background:#0f172a;color:#fff;border:0;border-radius:8px;padding:10px 18px;font:inherit;cursor:pointer}</style>
</head>
<body><main class="card"><h1>${escapeHtml(title)}</h1>${innerHtml}</main></body>
</html>`;
    return new NextResponse(html, {
        status,
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
            'Referrer-Policy': 'no-referrer',
        },
    });
}
export async function GET(_req: Request, context: {
    params: Promise<{
        token: string;
    }>;
}) {
    const secret = resolveTrackingSecret();
    if (!secret)
        return renderHtml('Survey unavailable', '<p>This survey link is no longer valid.</p>', 404);
    const { token } = await context.params;
    const claims = verifyTrackingToken<NpsTokenClaims>(token, 'nps', secret);
    if (!claims || !isValidNpsScore(claims.v)) {
        return renderHtml('Survey unavailable', '<p>This survey link is invalid or expired.</p>', 404);
    }
    const container = await createRequestContainer();
    try {
        const em = container.resolve<EntityManager>('em');
        const prompt = await em.findOne(MarketingSurveyPrompt, {
            tenantId: claims.t,
            organizationId: claims.o,
            runId: claims.r,
            stepId: claims.s,
        });
        if (!prompt) {
            return renderHtml('Survey not found', '<p>We could not locate this survey prompt.</p>', 404);
        }
        // Spec invariant: a second click overwrites the first score cleanly.
        prompt.score = claims.v;
        prompt.answeredAt = new Date();
        await em.flush();
        return renderHtml(`Thank you for rating us ${claims.v} / 10`, `<p>Your answer has been recorded. Would you like to share an optional comment?</p>
       <form method="POST">
         <textarea name="comment" maxlength="2000" placeholder="Tell us what shaped your score...">${escapeHtml(prompt.comment ?? '')}</textarea>
         <button type="submit">Save comment</button>
       </form>`, 200);
    }
    finally {
        const disposable = container as unknown as {
            dispose?: () => Promise<void>;
        };
        if (typeof disposable.dispose === 'function')
            await disposable.dispose();
    }
}
export async function POST(req: Request, context: {
    params: Promise<{
        token: string;
    }>;
}) {
    const secret = resolveTrackingSecret();
    if (!secret)
        return renderHtml('Survey unavailable', '<p>This survey link is no longer valid.</p>', 404);
    const { token } = await context.params;
    const claims = verifyTrackingToken<NpsTokenClaims>(token, 'nps', secret);
    if (!claims || !isValidNpsScore(claims.v)) {
        return renderHtml('Survey unavailable', '<p>This survey link is invalid or expired.</p>', 404);
    }
    let comment = '';
    const contentType = req.headers.get('content-type') ?? '';
    if (contentType.includes('application/json')) {
        const body = (await req.json().catch(() => ({}))) as {
            comment?: unknown;
        };
        comment = typeof body.comment === 'string' ? body.comment.trim().slice(0, 2000) : '';
    }
    else {
        const form = await req.formData().catch(() => null);
        const raw = form?.get('comment');
        comment = typeof raw === 'string' ? raw.trim().slice(0, 2000) : '';
    }
    const container = await createRequestContainer();
    try {
        const em = container.resolve<EntityManager>('em');
        const prompt = await em.findOne(MarketingSurveyPrompt, {
            tenantId: claims.t,
            organizationId: claims.o,
            runId: claims.r,
            stepId: claims.s,
        });
        if (!prompt) {
            return renderHtml('Survey not found', '<p>We could not locate this survey prompt.</p>', 404);
        }
        prompt.score = claims.v;
        prompt.comment = comment || null;
        prompt.answeredAt = new Date();
        await em.flush();
        return renderHtml('Feedback saved', '<p>Thank you for taking a moment to leave feedback.</p>', 200);
    }
    finally {
        const disposable = container as unknown as {
            dispose?: () => Promise<void>;
        };
        if (typeof disposable.dispose === 'function')
            await disposable.dispose();
    }
}
