import type { EntityManager } from "@mikro-orm/postgresql";
import { NextResponse } from "next/server";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingInboundHook } from "../../../../data/entities.js";
import { emitMarketingAutomationEvent } from "../../../../events.js";
import { dispatchEventToCampaigns } from "../../../../lib/dispatcher.js";
import { resolveTrackingSecret, verifyTrackingToken, type InboundTokenClaims } from "../../../../lib/engine/tokens.js";
export const metadata = {
    POST: { requireAuth: false },
};
export async function POST(req: Request, context: {
    params: Promise<{
        token: string;
    }>;
}) {
    const secret = resolveTrackingSecret();
    if (!secret) {
        return NextResponse.json({ error: 'Inbound hooks unavailable' }, { status: 404 });
    }
    const { token } = await context.params;
    const claims = verifyTrackingToken<InboundTokenClaims>(token, 'inbound', secret);
    if (!claims) {
        return NextResponse.json({ error: 'Invalid inbound hook token' }, { status: 401 });
    }
    let payload: Record<string, unknown> = {};
    try {
        const parsed = await req.json();
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            payload = parsed as Record<string, unknown>;
        }
    }
    catch {
        return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    try {
        const em = container.resolve<EntityManager>('em');
        const hook = await em.findOne(MarketingInboundHook, {
            id: claims.h,
            tenantId: claims.t,
            organizationId: claims.o,
            deletedAt: null,
        });
        if (!hook || hook.revokedAt) {
            return NextResponse.json({ error: 'Inbound hook not found or revoked' }, { status: 404 });
        }
        const scope = { tenantId: claims.t, organizationId: claims.o };
        const enrichedPayload = {
            ...payload,
            hookId: hook.id,
            campaignId: hook.campaignId,
        };
        const outcome = await dispatchEventToCampaigns(container, scope, 'marketing_automation.inbound.received', enrichedPayload);
        hook.receivedCount += 1;
        hook.lastReceivedAt = new Date();
        hook.lastOutcome = `enrolled:${outcome.enrolled},duplicates:${outcome.duplicates},skipped:${outcome.skipped}`;
        hook.updatedAt = new Date();
        await em.flush();
        await emitMarketingAutomationEvent('marketing_automation.inbound.received', {
            tenantId: claims.t,
            organizationId: claims.o,
            hookId: hook.id,
            campaignId: hook.campaignId,
        }).catch(() => undefined);
        return NextResponse.json({ ok: true, ...outcome });
    }
    finally {
        const disposable = container as unknown as {
            dispose?: () => Promise<void>;
        };
        if (typeof disposable.dispose === 'function')
            await disposable.dispose();
    }
}
