import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { z } from "zod";
import { listQuizzes, upsertQuizDraft } from "../../lib/quizzes.js";
import { readCapabilities } from "../../lib/capabilities.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.view'] },
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.campaigns.manage'] },
};
const bodySchema = z.object({
    title: z.string().trim().min(1).max(160),
    slug: z.string().trim().min(1).max(80),
    presentation: z.enum(['inline', 'lp', 'popup', 'slide_in']).optional(),
    captureMode: z.enum(['required', 'optional']).optional(),
    templateKey: z.string().optional(),
    salesChannelId: z.string().uuid().nullable().optional(),
});
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const capabilities = await readCapabilities(em);
    const rows = await listQuizzes(em, { tenantId: auth.tenantId, organizationId });
    return NextResponse.json({
        formsAvailable: capabilities.forms,
        items: rows.map((row) => ({
            id: row.id, title: row.title, slug: row.slug, status: row.status,
            presentation: row.presentation, salesChannelId: row.salesChannelId ?? null,
        })),
    });
}
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success)
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const row = await upsertQuizDraft(em, { tenantId: auth.tenantId, organizationId }, parsed.data);
    return NextResponse.json({ id: row.id, status: row.status }, { status: 201 });
}
