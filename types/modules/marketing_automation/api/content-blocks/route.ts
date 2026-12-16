import { NextResponse } from "next/server";
import { MarketingContentBlock } from "../../data/entities.js";
import { resolveMarketingRouteContext } from "../../lib/scope.js";
import { contentBlockSchema } from "../../lib/validators.js";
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
        const items = await em.find(MarketingContentBlock, { tenantId: scope.tenantId, organizationId: scope.organizationId, deletedAt: null }, { orderBy: { updatedAt: 'DESC' } });
        return NextResponse.json({
            items: items.map((b) => ({
                id: b.id,
                key: b.key,
                name: b.name,
                html: b.html,
                updatedAt: b.updatedAt.toISOString(),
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
        const parsed = contentBlockSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
            return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 400 });
        }
        const existing = await em.findOne(MarketingContentBlock, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            key: parsed.data.key,
            deletedAt: null,
        });
        if (existing) {
            return NextResponse.json({ error: 'marketing_automation.errors.blockKeyTaken' }, { status: 409 });
        }
        const now = new Date();
        const block = em.create(MarketingContentBlock, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            key: parsed.data.key,
            name: parsed.data.name,
            html: parsed.data.html,
            createdAt: now,
            updatedAt: now,
        });
        await em.persist(block).flush();
        return NextResponse.json({
            id: block.id,
            key: block.key,
            name: block.name,
            html: block.html,
            updatedAt: block.updatedAt.toISOString(),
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
        const block = await em.findOne(MarketingContentBlock, {
            id,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            deletedAt: null,
        });
        if (!block)
            return NextResponse.json({ error: 'Content block not found' }, { status: 404 });
        block.deletedAt = new Date();
        block.updatedAt = new Date();
        await em.flush();
        return NextResponse.json({ ok: true });
    }
    finally {
        await dispose();
    }
}
