import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { getAuthFromRequest } from "@open-mercato/shared/lib/auth/server";
import { organizationScopeRequiredResponse, resolveActiveOrganizationId } from "@open-mercato/shared/lib/auth/organizationScope";
import { createRequestContainer } from "@open-mercato/shared/lib/di/container";
export const metadata = { GET: { requireAuth: true, requireFeatures: ['marketing_automation.forms.manage'] } };
export async function GET(req: Request) {
    const auth = await getAuthFromRequest(req);
    if (!auth?.tenantId)
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const organizationId = resolveActiveOrganizationId(auth);
    if (!organizationId)
        return organizationScopeRequiredResponse();
    const entityId = new URL(req.url).searchParams.get('entityId') === 'customers:company' ? 'customers:company' : 'customers:person';
    const em = (await createRequestContainer()).resolve<EntityManager>('em');
    try {
        const { loadScopedActiveCustomFieldDefs } = await import("@open-mercato/core/modules/entities/lib/custom-entity-privacy");
        const defs = await loadScopedActiveCustomFieldDefs(em, entityId, { tenantId: auth.tenantId, organizationId });
        return NextResponse.json({
            fields: [...defs.values()].map((def) => {
                const config = def.configJson && typeof def.configJson === 'object' ? def.configJson as {
                    label?: string;
                } : null;
                return {
                    key: def.key,
                    label: typeof config?.label === 'string' && config.label.trim() ? config.label : def.key,
                    kind: def.kind,
                };
            }),
        });
    }
    catch {
        return NextResponse.json({ fields: [] });
    }
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read crm-fields",
    methods: {
        GET: {
            summary: "Read crm-fields",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
