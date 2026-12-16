import type { EntityManager } from "@mikro-orm/postgresql";
import { NextResponse } from "next/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingMessageSendEvent } from "../../../../data/entities.js";
import { resolveTrackingSecret, verifyTrackingToken, type OpenTokenClaims } from "../../../../lib/engine/tokens.js";
export const metadata = {
    GET: { requireAuth: false },
};
// 1x1 transparent GIF (43 bytes) — always returned regardless of token validity.
const TRANSPARENT_GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
export async function GET(_req: Request, context: {
    params: Promise<{
        token: string;
    }>;
}) {
    const secret = resolveTrackingSecret();
    if (secret) {
        try {
            const { token } = await context.params;
            const claims = verifyTrackingToken<OpenTokenClaims>(token, 'open', secret);
            if (claims) {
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
                        type: 'opened',
                        linkUrl: null,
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
        }
        catch {
            // Recording failures never break the pixel response.
        }
    }
    return new NextResponse(TRANSPARENT_GIF, {
        status: 200,
        headers: {
            'Content-Type': 'image/gif',
            'Cache-Control': 'no-store, no-cache, must-revalidate',
            'Referrer-Policy': 'no-referrer',
        },
    });
}
