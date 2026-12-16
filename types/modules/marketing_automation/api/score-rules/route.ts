import { NextResponse } from "next/server";
import { MarketingScoreRule } from "../../data/entities.js";
import { resolveMarketingRouteContext } from "../../lib/scope.js";
import { scoreRuleSchema, validateScoreRuleExpression } from "../../lib/validators.js";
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
        const items = await em.find(MarketingScoreRule, { tenantId: scope.tenantId, organizationId: scope.organizationId, deletedAt: null }, { orderBy: { updatedAt: 'DESC' } });
        return NextResponse.json({
            items: items.map((r) => ({
                id: r.id,
                name: r.name,
                description: r.description,
                points: r.points,
                isEnabled: r.isEnabled,
                expression: r.expression,
                updatedAt: r.updatedAt.toISOString(),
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
        const parsed = scoreRuleSchema.safeParse(await req.json().catch(() => null));
        if (!parsed.success) {
            return NextResponse.json({ error: 'Validation failed', issues: parsed.error.issues }, { status: 400 });
        }
        const selfRefError = validateScoreRuleExpression(parsed.data.expression);
        if (selfRefError) {
            return NextResponse.json({ error: selfRefError }, { status: 400 });
        }
        const now = new Date();
        const rule = em.create(MarketingScoreRule, {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            name: parsed.data.name,
            description: parsed.data.description ?? null,
            points: parsed.data.points,
            isEnabled: parsed.data.isEnabled,
            expression: (parsed.data.expression ?? null) as Record<string, unknown> | null,
            createdAt: now,
            updatedAt: now,
        });
        await em.persist(rule).flush();
        return NextResponse.json({
            id: rule.id,
            name: rule.name,
            description: rule.description,
            points: rule.points,
            isEnabled: rule.isEnabled,
            expression: rule.expression,
            updatedAt: rule.updatedAt.toISOString(),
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
        const rule = await em.findOne(MarketingScoreRule, {
            id,
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            deletedAt: null,
        });
        if (!rule)
            return NextResponse.json({ error: 'Score rule not found' }, { status: 404 });
        rule.deletedAt = new Date();
        rule.updatedAt = new Date();
        await em.flush();
        return NextResponse.json({ ok: true });
    }
    finally {
        await dispose();
    }
}
