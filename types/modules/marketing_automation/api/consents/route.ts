import { NextResponse } from "next/server";
import { MarketingConsent, MarketingConsentEvent } from "../../data/entities.js";
import { recordConsentDecision } from "../../lib/consent.js";
import { resolveMarketingRouteContext } from "../../lib/scope.js";
import { consentDecisionSchema } from "../../lib/validators.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.runs.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.consent.manage'] },
};
export async function GET(req: Request) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { em, scope, dispose } = resolved.ctx;
    try {
        const url = new URL(req.url);
        const state = url.searchParams.get('state') || undefined;
        const [consents, events] = await Promise.all([
            em.find(MarketingConsent, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                ...(state && state !== 'all' ? { state: state as 'subscribed' | 'unsubscribed' } : {}),
            }, { orderBy: { updatedAt: 'DESC' }, limit: 100 }),
            em.find(MarketingConsentEvent, { tenantId: scope.tenantId, organizationId: scope.organizationId }, { orderBy: { occurredAt: 'DESC' }, limit: 50 }),
        ]);
        return NextResponse.json({
            items: consents.map((c) => ({
                id: c.id,
                subjectEntityId: c.subjectEntityId,
                channel: c.channel,
                state: c.state,
                reason: c.reason,
                source: c.source,
                updatedAt: c.updatedAt.toISOString(),
            })),
            events: events.map((e) => ({
                id: e.id,
                subjectEntityId: e.subjectEntityId,
                channel: e.channel,
                state: e.state,
                reason: e.reason,
                source: e.source,
                campaignId: e.campaignId,
                occurredAt: e.occurredAt.toISOString(),
            })),
        });
    }
    finally {
        await dispose();
    }
}
export async function POST(req: Request) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { em, scope, dispose } = resolved.ctx;
    try {
        const parsed = consentDecisionSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
            return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 400 });
        }
        const { consent, event } = await recordConsentDecision(em, scope, parsed.data);
        return NextResponse.json({
            id: consent.id,
            eventId: event.id,
            subjectEntityId: consent.subjectEntityId,
            channel: consent.channel,
            state: consent.state,
            reason: consent.reason,
            source: consent.source,
            updatedAt: consent.updatedAt.toISOString(),
        }, { status: 201 });
    }
    finally {
        await dispose();
    }
}
