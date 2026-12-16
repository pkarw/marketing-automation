import type { EntityManager } from "@mikro-orm/postgresql";
import { NextResponse } from "next/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingMessageSendEvent } from "../../../../data/entities.js";
import { isSafeRedirectUrl, resolveTrackingSecret, verifyTrackingToken, type ClickTokenClaims, } from "../../../../lib/engine/tokens.js";
export const metadata = {
    GET: { requireAuth: false },
};
export async function GET(_req: Request, context: {
    params: Promise<{
        token: string;
    }>;
}) {
    const secret = resolveTrackingSecret();
    if (!secret) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const { token } = await context.params;
    const claims = verifyTrackingToken<ClickTokenClaims>(token, 'click', secret);
    if (!claims || !isSafeRedirectUrl(claims.u)) {
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    try {
        const container = await createRequestContainer();
        try {
            const em = container.resolve<EntityManager>('em');
            const now = new Date();
            const row = em.create(MarketingMessageSendEvent, {
                tenantId: claims.t,
                organizationId: claims.o,
                campaignId: claims.c,
                runId: claims.r,
                stepId: claims.s,
                sendId: claims.m ?? null,
                type: 'clicked',
                linkUrl: claims.u,
                occurredAt: now,
                createdAt: now,
            });
            await em.persist(row).flush();
        }
        finally {
            const disposable = container as unknown as {
                dispose?: () => Promise<void>;
            };
            if (typeof disposable.dispose === 'function')
                await disposable.dispose();
        }
    }
    catch {
        // Recording failures must never prevent the recipient from reaching the destination.
    }
    return NextResponse.redirect(claims.u, {
        status: 302,
        headers: {
            'Cache-Control': 'no-store',
            'Referrer-Policy': 'no-referrer',
        },
    });
}
