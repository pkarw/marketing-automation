import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../openapi.js";
import { NextResponse } from "next/server";
import type { EntityManager } from "@mikro-orm/postgresql";
import { customerLoyaltySummary } from "../../../lib/loyalty.js";
import { resolvePortalCustomer } from "../../../lib/portal-auth.js";
import { withPrimaryRead } from "../../../lib/concurrency.js";
export const metadata = {
    GET: {
        requireAuth: false,
        requireCustomerAuth: true,
        requireCustomerFeatures: ['portal.marketing.loyalty.view'],
    },
};
export async function GET(req: Request) {
    const resolved = await resolvePortalCustomer(req, ['portal.marketing.loyalty.view']);
    if ('error' in resolved)
        return resolved.error;
    const em = resolved.container.resolve<EntityManager>('em');
    const summary = await withPrimaryRead(() => customerLoyaltySummary(em, resolved.scope, resolved.subjectEntityId));
    return NextResponse.json(summary);
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Read portal/loyalty",
    methods: {
        GET: {
            summary: "Read portal/loyalty",
            tags: ['Marketing Automation'],
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
