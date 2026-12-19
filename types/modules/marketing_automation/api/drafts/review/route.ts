import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { MarketingCampaign, MarketingEmailTemplate, MarketingSegment } from "../../../data/entities.js";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
const routeMetadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
export const metadata = routeMetadata;
const bodySchema = z.object({
    kind: z.enum(['campaign', 'template', 'segment']),
    id: z.string().uuid(),
});
/**
 * Marks an AI or MCP draft as reviewed.
 *
 * It does not publish. Enabling a campaign and scheduling a broadcast stay on their own endpoints.
 */
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid review', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const container = await createRequestContainer();
    const em = container.resolve<EntityManager>('em');
    const scope = { tenantId: auth.tenantId, organizationId, id: parsed.data.id, deletedAt: null };
    const now = new Date();
    const row = parsed.data.kind === 'template'
        ? await findOneWithDecryption(em, MarketingEmailTemplate, scope, undefined, scope)
        : parsed.data.kind === 'segment'
            ? await findOneWithDecryption(em, MarketingSegment, scope, undefined, scope)
            : await findOneWithDecryption(em, MarketingCampaign, scope, undefined, scope);
    if (!row)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    row.reviewedAt = now;
    await em.flush();
    const enabled = parsed.data.kind === 'campaign' && 'isEnabled' in row ? row.isEnabled : null;
    return NextResponse.json({ id: row.id, reviewedAt: now.toISOString(), isEnabled: enabled });
}
export const openApi = {
    POST: { summary: 'Mark an AI or MCP draft as reviewed without publishing it', tags: ['Marketing Automation'], responses: { 200: { description: 'Reviewed' } } },
};
