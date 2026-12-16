import type { EntityManager } from "@mikro-orm/postgresql";
import { NextResponse } from "next/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingCampaignRun } from "../../../../data/entities.js";
import { recordConsentDecision } from "../../../../lib/consent.js";
import { resolveTrackingSecret, verifyTrackingToken, type UnsubscribeTokenClaims } from "../../../../lib/engine/tokens.js";
export const metadata = {
    GET: { requireAuth: false },
    POST: { requireAuth: false },
};
function htmlPage(title: string, body: string, status: number): NextResponse {
    const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /><title>${title}</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;background:#f8fafc;color:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:16px}.card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;max-width:460px;padding:32px;box-shadow:0 1px 3px rgba(0,0,0,.06)}h1{margin:0 0 12px;font-size:20px}p{margin:0;line-height:1.5;color:#475569}</style>
</head>
<body><main class="card"><h1>${title}</h1><p>${body}</p></main></body>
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
async function handleUnsubscribe(token: string): Promise<NextResponse> {
    const secret = resolveTrackingSecret();
    if (!secret) {
        return htmlPage('Link unavailable', 'This unsubscribe link is invalid or expired. Please contact support to update your email preferences.', 404);
    }
    const claims = verifyTrackingToken<UnsubscribeTokenClaims>(token, 'unsubscribe', secret);
    if (!claims) {
        return htmlPage('Link unavailable', 'This unsubscribe link is invalid or expired. Please contact support to update your email preferences.', 404);
    }
    const container = await createRequestContainer();
    try {
        const em = container.resolve<EntityManager>('em');
        const run = await em.findOne(MarketingCampaignRun, {
            id: claims.r,
            tenantId: claims.t,
            organizationId: claims.o,
        });
        if (!run || !run.subjectEntityId) {
            return htmlPage('Subscription record not found', 'We could not find an active subscription for this link. Please reach out to support if you still receive messages.', 404);
        }
        await recordConsentDecision(em, { tenantId: claims.t, organizationId: claims.o }, {
            subjectEntityId: run.subjectEntityId,
            channel: 'email',
            state: 'unsubscribed',
            reason: 'one_click_unsubscribe',
            source: 'customer',
            campaignId: claims.c,
        });
        return htmlPage('You have been unsubscribed', 'Your email address has been removed from future marketing campaigns. Transactional messages related to your orders or account are unaffected.', 200);
    }
    catch {
        return htmlPage('Could not complete unsubscribe', 'Something went wrong while saving your preference. Please try again in a moment or contact support.', 500);
    }
    finally {
        const disposable = container as unknown as {
            dispose?: () => Promise<void>;
        };
        if (typeof disposable.dispose === 'function')
            await disposable.dispose();
    }
}
export async function GET(_req: Request, context: {
    params: Promise<{
        token: string;
    }>;
}) {
    const { token } = await context.params;
    return handleUnsubscribe(token);
}
export async function POST(_req: Request, context: {
    params: Promise<{
        token: string;
    }>;
}) {
    const { token } = await context.params;
    return handleUnsubscribe(token);
}
