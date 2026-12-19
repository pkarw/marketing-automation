import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { z } from "zod";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { generateAuditPack } from "../../../lib/audit-pack.js";
export const metadata = {
    POST: { requireAuth: true, requireFeatures: ['marketing_automation.privacy.audit'] },
};
const bodySchema = z.object({
    scopeKind: z.enum(['subject', 'tenant']),
    subjectEntityId: z.string().uuid().nullable().optional(),
    format: z.enum(['zip', 'pdf']).default('zip'),
});
export async function POST(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const parsed = bodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid payload', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    if (parsed.data.scopeKind === 'subject' && !parsed.data.subjectEntityId) {
        return NextResponse.json({ error: 'Contact required', code: 'marketing_automation.validation.invalidPayload' }, { status: 400 });
    }
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const pack = await generateAuditPack(em, { tenantId: auth.tenantId, organizationId }, {
        ...parsed.data,
        generatedBy: auth.sub ?? null,
    });
    return NextResponse.json(pack);
}
