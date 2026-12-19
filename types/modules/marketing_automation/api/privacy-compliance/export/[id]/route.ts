import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../openapi.js";
import { z } from "zod";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
import { readAuditPack } from "../../../../lib/audit-pack.js";
export const metadata = {
    GET: { requireAuth: true, requireFeatures: ['marketing_automation.privacy.audit'] },
};
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const id = new URL(req.url).pathname.split('/').filter(Boolean).at(-1) ?? '';
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    const pack = await readAuditPack(em, { tenantId: auth.tenantId, organizationId }, id);
    if (!pack)
        return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({
        id: pack.id,
        fileSha256: pack.fileSha256,
        format: pack.format,
        payload: pack.payload,
    });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read privacy-compliance/export/id",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        GET: {
            summary: "Read privacy-compliance/export/id",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
