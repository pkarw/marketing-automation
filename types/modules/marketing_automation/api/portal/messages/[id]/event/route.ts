import type { OpenApiRouteDoc } from "@open-mercato/shared/lib/openapi/types";
import { marketingErrorSchema, marketingJsonResponseSchema } from "../../../../openapi.js";
import { NextResponse } from "next/server";
import { z } from "zod";
import type { EntityManager } from "@mikro-orm/postgresql";
import { findOneWithDecryption } from "@open-mercato/shared/lib/encryption/find";
import { MarketingPortalMessage } from "../../../../../data/entities.js";
import { enforceMarketingRateLimit, portalRateLimitConfig } from "../../../../../lib/rate-limit.js";
import { readBoundedJson } from "../../../../../lib/bounded-json.js";
import { resolvePortalCustomer } from "../../../../../lib/portal-auth.js";
const routeMetadata = {
    POST: {
        requireAuth: false,
        requireCustomerAuth: true,
        requireCustomerFeatures: ['portal.marketing.messages.manage'],
    },
};
export const metadata = routeMetadata;
const bodySchema = z.object({
    type: z.enum(['impression', 'click', 'dismiss']),
});
export async function POST(req: Request, context: {
    params: Promise<{
        id: string;
    }>;
}) {
    const resolved = await resolvePortalCustomer(req, ['portal.marketing.messages.manage']);
    if ('error' in resolved) {
        const status = resolved.error.status;
        return NextResponse.json({ ok: false, error: status === 401 ? 'Unauthorized' : 'This account is not linked to a person record' }, { status });
    }
    const limited = await enforceMarketingRateLimit({
        req,
        container: resolved.container,
        config: portalRateLimitConfig,
        namespace: 'portal-message-event',
        credential: resolved.subjectEntityId,
        errorMessage: 'Too many message events',
        posture: 'fail-closed',
    });
    if (limited)
        return limited;
    const bounded = await readBoundedJson(req);
    if (!bounded.ok)
        return bounded.response;
    const parsed = bodySchema.safeParse(bounded.value);
    if (!parsed.success)
        return NextResponse.json({ ok: false, error: 'Invalid payload' }, { status: 400 });
    const { id } = await context.params;
    const em = resolved.container.resolve<EntityManager>('em');
    const row = await findOneWithDecryption(em, MarketingPortalMessage, {
        id,
        ...resolved.scope,
        customerId: resolved.subjectEntityId,
    }, undefined, resolved.scope);
    if (!row)
        return NextResponse.json({ ok: false, error: 'Not found' }, { status: 404 });
    const now = new Date();
    if (parsed.data.type === 'impression')
        row.impressions += 1;
    if (parsed.data.type === 'click')
        row.clickedAt = now;
    if (parsed.data.type === 'dismiss')
        row.dismissedAt = now;
    await em.flush();
    return NextResponse.json({ ok: true });
}
export const openApi: OpenApiRouteDoc = {
    tag: 'Marketing Automation',
    summary: "Create or run portal/messages/id/event",
    pathParams: z.object({ "id": z.string().min(1) }),
    methods: {
        POST: {
            summary: "Create or run portal/messages/id/event",
            tags: ['Marketing Automation'],
            requestBody: { contentType: 'application/json', schema: bodySchema },
            responses: [{ status: 200, description: 'Success', schema: marketingJsonResponseSchema }],
            errors: [
                { status: 400, description: 'Error', schema: marketingErrorSchema },
                { status: 401, description: 'Error', schema: marketingErrorSchema },
                { status: 403, description: 'Error', schema: marketingErrorSchema },
                { status: 404, description: 'Error', schema: marketingErrorSchema },
                { status: 429, description: 'Error', schema: marketingErrorSchema },
            ],
        },
    },
};
