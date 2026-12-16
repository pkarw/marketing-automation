import { NextResponse } from "next/server";
import { MarketingCampaign, MarketingInboundHook } from "../../data/entities.js";
import { resolveTrackingSecret, signTrackingToken } from "../../lib/engine/tokens.js";
import { resolveMarketingRouteContext } from "../../lib/scope.js";
import { inboundHookSchema } from "../../lib/validators.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
    DELETE: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export async function GET(req: Request) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { em, scope, dispose } = resolved.ctx;
    try {
        const [hooks, campaigns] = await Promise.all([
            em.find(MarketingInboundHook, { tenantId: scope.tenantId, organizationId: scope.organizationId, deletedAt: null }, { orderBy: { updatedAt: 'DESC' } }),
            em.find(MarketingCampaign, {
                tenantId: scope.tenantId,
                organizationId: scope.organizationId,
                deletedAt: null,
            }),
        ]);
        const campaignNames = new Map(campaigns.map((c) => [c.id, c.name]));
        const secret = resolveTrackingSecret();
        return NextResponse.json({
            items: hooks.map((h) => ({
                id: h.id,
                name: h.name,
                campaignId: h.campaignId,
                campaignName: campaignNames.get(h.campaignId) ?? h.campaignId,
                revokedAt: h.revokedAt?.toISOString() ?? null,
                receivedCount: h.receivedCount,
                lastReceivedAt: h.lastReceivedAt?.toISOString() ?? null,
                lastOutcome: h.lastOutcome,
                signedPath: secret
                    ? `/api/marketing_automation/public/inbound/${encodeURIComponent(signTrackingToken({ p: 'inbound', t: scope.tenantId, o: scope.organizationId, h: h.id }, secret))}`
                    : null,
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
        const parsed = inboundHookSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
            return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 400 });
        }
        const campaign = await em.findOne(MarketingCampaign, {
            id: parsed.data.campaignId,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            deletedAt: null,
        });
        if (!campaign) {
            return NextResponse.json({ error: 'Campaign not found' }, { status: 404 });
        }
        const now = new Date();
        const hook = em.create(MarketingInboundHook, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            campaignId: campaign.id,
            name: parsed.data.name,
            receivedCount: 0,
            createdAt: now,
            updatedAt: now,
        });
        await em.persist(hook).flush();
        const secret = resolveTrackingSecret();
        return NextResponse.json({
            id: hook.id,
            name: hook.name,
            campaignId: hook.campaignId,
            signedPath: secret
                ? `/api/marketing_automation/public/inbound/${encodeURIComponent(signTrackingToken({ p: 'inbound', t: scope.tenantId, o: scope.organizationId, h: hook.id }, secret))}`
                : null,
        }, { status: 201 });
    }
    finally {
        await dispose();
    }
}
export async function DELETE(req: Request) {
    const resolved = await resolveMarketingRouteContext(req);
    if (!resolved.ok)
        return resolved.response;
    const { em, scope, dispose } = resolved.ctx;
    try {
        const id = new URL(req.url).searchParams.get('id');
        if (!id)
            return NextResponse.json({ error: 'Missing id' }, { status: 400 });
        const hook = await em.findOne(MarketingInboundHook, {
            id,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            deletedAt: null,
        });
        if (!hook)
            return NextResponse.json({ error: 'Hook not found' }, { status: 404 });
        const now = new Date();
        hook.revokedAt = now;
        hook.deletedAt = now;
        hook.updatedAt = now;
        await em.flush();
        return NextResponse.json({ ok: true });
    }
    finally {
        await dispose();
    }
}
