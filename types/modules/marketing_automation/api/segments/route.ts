import { NextResponse } from "next/server";
import { MarketingSegment } from "../../data/entities.js";
import { resolveMarketingRouteContext } from "../../lib/scope.js";
import { segmentSchema } from "../../lib/validators.js";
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
        const items = await em.find(MarketingSegment, { tenantId: scope.tenantId, organizationId: scope.organizationId, deletedAt: null }, { orderBy: { updatedAt: 'DESC' } });
        return NextResponse.json({
            items: items.map((s) => ({
                id: s.id,
                slug: s.slug,
                name: s.name,
                description: s.description,
                expression: s.expression,
                updatedAt: s.updatedAt.toISOString(),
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
        const parsed = segmentSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
            return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 400 });
        }
        const existing = await em.findOne(MarketingSegment, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            slug: parsed.data.slug,
            deletedAt: null,
        });
        if (existing) {
            return NextResponse.json({ error: 'Segment slug already exists' }, { status: 409 });
        }
        const now = new Date();
        const segment = em.create(MarketingSegment, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            slug: parsed.data.slug,
            name: parsed.data.name,
            description: parsed.data.description ?? null,
            expression: (parsed.data.expression ?? null) as Record<string, unknown> | null,
            createdAt: now,
            updatedAt: now,
        });
        await em.persist(segment).flush();
        return NextResponse.json({
            id: segment.id,
            slug: segment.slug,
            name: segment.name,
            description: segment.description,
            expression: segment.expression,
            updatedAt: segment.updatedAt.toISOString(),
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
        const segment = await em.findOne(MarketingSegment, {
            id,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            deletedAt: null,
        });
        if (!segment)
            return NextResponse.json({ error: 'Segment not found' }, { status: 404 });
        segment.deletedAt = new Date();
        segment.updatedAt = new Date();
        await em.flush();
        return NextResponse.json({ ok: true });
    }
    finally {
        await dispose();
    }
}
